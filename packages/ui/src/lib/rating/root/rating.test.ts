import { hydrate, tick, unmount } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { commands, userEvent } from 'vitest/browser';
import { axeViolations } from '../../test-utils/axe.js';
import {
	expectFocusVisibleImpliesFocusWithin,
	expectNoFalseFocusAttributes
} from '../../test-utils/focus-contract.js';
import { mountInDisabledFieldset } from '../../test-utils/disabled-fieldset.js';
import { wait } from '../../test-utils/real-input.js';
import { createTouchMove } from '../../test-utils/touch.js';
import type { RatingChangeDetails } from '../types.js';
import RatingFormTest from './rating-form-test.svelte';
import RatingTest from './rating-test.svelte';

function byTestId<T extends HTMLElement = HTMLElement>(id: string): T {
	const element = document.querySelector<T>(`[data-testid="${id}"]`);
	if (!element) throw new Error(`No element with data-testid="${id}"`);
	return element;
}

function item(index: number): HTMLElement {
	return byTestId(`item-${index}`);
}

function boundValue(): number | null {
	return JSON.parse(byTestId('bound-value').textContent ?? 'null');
}

/** Dispatches a pointer event on an element, and waits for the DOM to catch up. */
async function pointer(target: Element, type: string, clientX?: number) {
	const rect = target.getBoundingClientRect();
	target.dispatchEvent(
		new PointerEvent(type, {
			clientX: clientX ?? rect.left + rect.width / 2,
			clientY: rect.top + rect.height / 2,
			pointerId: 1,
			button: 0,
			buttons: type === 'pointerup' ? 0 : 1,
			bubbles: true,
			cancelable: true,
			composed: true
		})
	);
	await tick();
}

/**
 * Dispatches one event of a drag on `target`, at a fraction of the width of `over`. A finger
 * sends each move to the item it pressed first, thus the target stays the same while the
 * position goes across the items.
 */
async function drag(
	target: Element,
	type: string,
	over: Element,
	fraction = 0.5,
	pointerType = 'touch'
) {
	const rect = over.getBoundingClientRect();
	target.dispatchEvent(
		new PointerEvent(type, {
			clientX: rect.left + rect.width * fraction,
			clientY: rect.top + rect.height / 2,
			pointerId: 9,
			pointerType,
			button: 0,
			buttons: type === 'pointerup' || type === 'pointercancel' ? 0 : 1,
			bubbles: true,
			cancelable: true,
			composed: true
		})
	);
	await tick();
}

function outputText(): string | undefined {
	return byTestId('output').textContent?.trim();
}

/** A press on the left part of an item, where a half rating is. */
async function pressHalf(target: Element) {
	const rect = target.getBoundingClientRect();
	await pointer(target, 'pointerdown', rect.left + rect.width * 0.25);
}

describe('Rating', () => {
	it('renders a radio group named by the label, with one radio per item', async () => {
		const screen = await render(RatingTest, { defaultValue: 3 });

		const group = screen.getByRole('radiogroup', { name: 'Quality' });
		expect(group.element()).toBe(byTestId('root'));
		expect(byTestId('root').getAttribute('aria-labelledby')).toBe(byTestId('label').id);

		const radios = screen.getByRole('radio').all();
		expect(radios).toHaveLength(5);
		expect(item(2).getAttribute('aria-checked')).toBe('true');
		expect(item(1).getAttribute('aria-checked')).toBe('false');
		expect(item(2).getAttribute('aria-label')).toBe('3 of 5');
		expect(byTestId('output').textContent?.trim()).toBe('3 of 5');
	});

	it('fills each item up to the value, and part of one item at a half rating', async () => {
		await render(RatingTest, { defaultValue: 2.5, precision: 0.5 });

		expect(item(1).style.getPropertyValue('--rating-item-fill')).toBe('1');
		expect(item(2).style.getPropertyValue('--rating-item-fill')).toBe('0.5');
		expect(item(3).style.getPropertyValue('--rating-item-fill')).toBe('0');
		expect(item(2).getAttribute('data-partial')).toBe('true');
		expect(item(1).hasAttribute('data-partial')).toBe(false);
	});

	it('writes the value of the item the pointer presses', async () => {
		const changes: Array<[number, RatingChangeDetails]> = [];
		const ends: number[] = [];
		await render(RatingTest, {
			onChange: (value, details) => changes.push([value, details]),
			onChangeEnd: (value) => ends.push(value)
		});

		await pointer(item(3), 'pointerdown');

		expect(boundValue()).toBe(4);
		expect(changes).toHaveLength(1);
		expect(changes[0][0]).toBe(4);
		expect(changes[0][1].reason).toBe('pointer');
		// The press starts a drag: its end comes at the release.
		expect(ends).toEqual([]);

		await pointer(item(3), 'pointerup');
		expect(ends).toEqual([4]);
	});

	it('takes the half the pointer is on at a precision of 0.5', async () => {
		await render(RatingTest, { precision: 0.5 });

		await pressHalf(item(2));

		expect(boundValue()).toBe(2.5);
	});

	it('puts the value back to 0 at the release of a press on the value, and reports the reason', async () => {
		const reasons: string[] = [];
		const ends: Array<[number, string]> = [];
		await render(RatingTest, {
			defaultValue: 4,
			onChange: (_value, details) => reasons.push(details.reason),
			onChangeEnd: (value, details) => ends.push([value, details.reason])
		});

		// The press alone can still become a drag: it changes nothing.
		await pointer(item(3), 'pointerdown');
		expect(boundValue()).toBe(4);
		expect(reasons).toEqual([]);

		await pointer(item(3), 'pointerup');

		expect(boundValue()).toBe(0);
		expect(reasons).toEqual(['clear']);
		expect(ends).toEqual([[0, 'clear']]);
	});

	it('keeps the value on a press on the value when allowClear is off', async () => {
		const onChange = vi.fn();
		const onChangeEnd = vi.fn();
		await render(RatingTest, { defaultValue: 4, allowClear: false, onChange, onChangeEnd });

		await pointer(item(3), 'pointerdown');
		expect(boundValue()).toBe(4);
		await pointer(item(3), 'pointerup');

		expect(boundValue()).toBe(4);
		expect(onChange).not.toHaveBeenCalled();
		expect(onChangeEnd).not.toHaveBeenCalled();
	});

	it('shows the value under the pointer, and the value again when the pointer leaves', async () => {
		await render(RatingTest, { defaultValue: 1 });

		await pointer(item(3), 'pointerenter');

		expect(byTestId('output').textContent?.trim()).toBe('4 of 5');
		expect(byTestId('root').getAttribute('data-hovering')).toBe('true');
		expect(item(2).getAttribute('data-highlighted')).toBe('true');
		expect(boundValue()).toBe(1);

		await pointer(byTestId('root'), 'pointerleave');

		expect(byTestId('output').textContent?.trim()).toBe('1 of 5');
		expect(byTestId('root').hasAttribute('data-hovering')).toBe(false);
	});

	it('leaves no preview after a press with a finger', async () => {
		await render(RatingTest, { defaultValue: 1 });

		const target = item(3);
		const rect = target.getBoundingClientRect();
		for (const type of ['pointerenter', 'pointerdown', 'pointerup']) {
			target.dispatchEvent(
				new PointerEvent(type, {
					clientX: rect.left + rect.width / 2,
					clientY: rect.top + rect.height / 2,
					pointerId: 7,
					pointerType: 'touch',
					button: 0,
					buttons: type === 'pointerup' ? 0 : 1,
					bubbles: true,
					cancelable: true,
					composed: true
				})
			);
			await tick();
		}

		// A finger cannot rest on an item, and the leave that ends a preview does not come from
		// each browser: a preview that stays on is a preview that never goes.
		expect(boundValue()).toBe(4);
		expect(byTestId('root').hasAttribute('data-hovering')).toBe(false);
		expect(byTestId('output').textContent?.trim()).toBe('4 of 5');
	});

	describe('drag', () => {
		it('follows a finger across the items, and reports one end at the release', async () => {
			const changes: number[] = [];
			const ends: number[] = [];
			await render(RatingTest, {
				onChange: (value) => changes.push(value),
				onChangeEnd: (value) => ends.push(value)
			});

			const first = item(0);
			await drag(first, 'pointerdown', first);
			expect(boundValue()).toBe(1);

			for (const index of [1, 2, 3]) {
				await drag(first, 'pointermove', item(index));
				expect(boundValue()).toBe(index + 1);
				expect(outputText()).toBe(`${index + 1} of 5`);
				expect(item(index).getAttribute('data-highlighted')).toBe('true');
			}

			await drag(first, 'pointermove', item(2));
			expect(boundValue()).toBe(3);
			expect(ends).toEqual([]);

			await drag(first, 'pointerup', item(2));

			expect(changes).toEqual([1, 2, 3, 4, 3]);
			expect(ends).toEqual([3]);
			expect(byTestId('root').hasAttribute('data-hovering')).toBe(false);
			// In a radio group the focus follows the value.
			expect(document.activeElement).toBe(item(2));
		});

		it('takes the last item past the end of the row, and the lowest value past its start', async () => {
			await render(RatingTest, { defaultValue: 1 });

			const pressed = item(1);
			await drag(pressed, 'pointerdown', pressed);
			expect(boundValue()).toBe(2);
			await drag(pressed, 'pointermove', item(4), 3);
			expect(boundValue()).toBe(5);

			// The lowest value is the one the arrows reach: 0 while allowClear is on.
			await drag(pressed, 'pointermove', item(0), -2);
			expect(boundValue()).toBe(0);
			expect(outputText()).toBe('No rating');
			await drag(pressed, 'pointerup', item(0), -2);
		});

		it('stops at the first item past the start of the row when allowClear is off', async () => {
			await render(RatingTest, { defaultValue: 4, allowClear: false });

			const pressed = item(3);
			await drag(pressed, 'pointerdown', pressed);
			await drag(pressed, 'pointermove', item(0), -2);

			expect(boundValue()).toBe(1);
		});

		it('follows the halves of the items at a precision of 0.5', async () => {
			const changes: number[] = [];
			await render(RatingTest, { precision: 0.5, onChange: (value) => changes.push(value) });

			const first = item(0);
			await drag(first, 'pointerdown', first, 0.25);
			await drag(first, 'pointermove', first, 0.75);
			await drag(first, 'pointermove', item(1), 0.25);
			await drag(first, 'pointermove', item(2), 0.75);
			await drag(first, 'pointerup', item(2), 0.75);

			expect(changes).toEqual([0.5, 1, 1.5, 3]);
			expect(byTestId('root').getAttribute('aria-valuenow')).toBe('3');
		});

		it('measures from the right edge in a right-to-left context', async () => {
			await render(RatingTest, { precision: 0.5, dir: 'rtl' });

			// The first item is on the right, and its start is its right edge.
			expect(item(0).getBoundingClientRect().left).toBeGreaterThan(
				item(4).getBoundingClientRect().left
			);

			const first = item(0);
			await drag(first, 'pointerdown', first, 0.75);
			expect(boundValue()).toBe(0.5);

			await drag(first, 'pointermove', item(2), 0.25);
			expect(boundValue()).toBe(3);

			await drag(first, 'pointermove', item(3), 0.75);
			expect(boundValue()).toBe(3.5);

			await drag(first, 'pointermove', item(4), -3);
			expect(boundValue()).toBe(5);
			await drag(first, 'pointerup', item(4), -3);
		});

		it('shows the drag in controlled mode, and drops the preview at a pointercancel', async () => {
			const onChange = vi.fn();
			await render(RatingTest, { value: 2, controlledValue: true, onChange });

			const pressed = item(1);
			await drag(pressed, 'pointerdown', pressed);
			await drag(pressed, 'pointermove', item(4));

			// The parent refuses each change, and the reader still sees where the finger is.
			expect(onChange).toHaveBeenLastCalledWith(5, expect.objectContaining({ reason: 'pointer' }));
			expect(outputText()).toBe('5 of 5');
			expect(byTestId('root').getAttribute('data-hovering')).toBe('true');

			await drag(pressed, 'pointercancel', item(4));

			expect(outputText()).toBe('2 of 5');
			expect(byTestId('root').hasAttribute('data-hovering')).toBe(false);

			// The cancel ended the drag: a later move changes nothing.
			onChange.mockClear();
			await drag(pressed, 'pointermove', item(0));
			expect(onChange).not.toHaveBeenCalled();
		});

		it('drops the preview of a mouse at a pointercancel', async () => {
			await render(RatingTest);

			const first = item(0);
			await drag(first, 'pointerdown', first, 0.5, 'mouse');
			await drag(first, 'pointermove', item(4), 0.5, 'mouse');
			expect(byTestId('root').getAttribute('data-hovering')).toBe('true');

			await drag(first, 'pointercancel', item(4), 0.5, 'mouse');

			expect(boundValue()).toBe(0);
			expect(byTestId('root').hasAttribute('data-hovering')).toBe(false);
			expect(outputText()).toBe('No rating');
		});

		it('ignores a drag while disabled or read only', async () => {
			for (const props of [{ disabled: true }, { readonly: true }]) {
				const onChange = vi.fn();
				const screen = await render(RatingTest, { defaultValue: 2, onChange, ...props });

				const pressed = item(1);
				await drag(pressed, 'pointerdown', pressed);
				await drag(pressed, 'pointermove', item(4));
				await drag(pressed, 'pointerup', item(4));

				expect(boundValue()).toBe(2);
				expect(outputText()).toBe('2 of 5');
				expect(onChange).not.toHaveBeenCalled();
				screen.unmount();
			}
		});

		it('sets the value one time at a tap of a finger', async () => {
			const changes: number[] = [];
			const ends: number[] = [];
			await render(RatingTest, {
				onChange: (value) => changes.push(value),
				onChangeEnd: (value) => ends.push(value)
			});

			const target = item(2);
			await drag(target, 'pointerdown', target, 0.5);
			await drag(target, 'pointermove', target, 0.6);
			await drag(target, 'pointerup', target, 0.6);

			expect(changes).toEqual([3]);
			expect(ends).toEqual([3]);
			expect(outputText()).toBe('3 of 5');
		});

		it('keeps the clear of a tap on the value when the finger moves inside the item', async () => {
			await render(RatingTest, { defaultValue: 3 });

			const target = item(2);
			await drag(target, 'pointerdown', target, 0.5);
			await drag(target, 'pointermove', target, 0.7);
			await drag(target, 'pointerup', target, 0.7);

			expect(boundValue()).toBe(0);
		});

		it('follows a drag that starts on the value, without a clear on the way', async () => {
			const changes: number[] = [];
			const ends: number[] = [];
			await render(RatingTest, {
				defaultValue: 3,
				onChange: (value) => changes.push(value),
				onChangeEnd: (value) => ends.push(value)
			});

			const pressed = item(2);
			await drag(pressed, 'pointerdown', pressed);
			// The press does not know yet whether it is a tap or a drag: the stars stay filled.
			expect(boundValue()).toBe(3);
			expect(outputText()).toBe('3 of 5');
			expect(changes).toEqual([]);

			await drag(pressed, 'pointermove', item(1));
			expect(boundValue()).toBe(2);
			await drag(pressed, 'pointermove', item(0));
			expect(boundValue()).toBe(1);
			await drag(pressed, 'pointerup', item(0));

			expect(changes).toEqual([2, 1]);
			expect(ends).toEqual([1]);
			expect(boundValue()).toBe(1);
		});

		it('does not clear when a drag from the value comes back to it before the release', async () => {
			const changes: number[] = [];
			const ends: number[] = [];
			await render(RatingTest, {
				defaultValue: 3,
				onChange: (value) => changes.push(value),
				onChangeEnd: (value) => ends.push(value)
			});

			const pressed = item(2);
			await drag(pressed, 'pointerdown', pressed);
			await drag(pressed, 'pointermove', item(3));
			await drag(pressed, 'pointermove', item(2));
			await drag(pressed, 'pointerup', item(2));

			expect(changes).toEqual([4, 3]);
			expect(ends).toEqual([3]);
			expect(boundValue()).toBe(3);
		});

		it('keeps the value at a pointercancel of a press on the value', async () => {
			const onChange = vi.fn();
			const onChangeEnd = vi.fn();
			await render(RatingTest, { defaultValue: 3, onChange, onChangeEnd });

			const pressed = item(2);
			await drag(pressed, 'pointerdown', pressed);
			await drag(pressed, 'pointercancel', pressed);

			expect(boundValue()).toBe(3);
			expect(outputText()).toBe('3 of 5');
			expect(onChange).not.toHaveBeenCalled();
			expect(onChangeEnd).not.toHaveBeenCalled();
			expect(byTestId('root').hasAttribute('data-dragging')).toBe(false);
		});

		it('goes back to the value before the press at a pointercancel of a drag', async () => {
			const changes: number[] = [];
			const onChangeEnd = vi.fn();
			await render(RatingTest, {
				defaultValue: 2,
				onChange: (value: number) => changes.push(value),
				onChangeEnd
			});

			const pressed = item(3);
			await drag(pressed, 'pointerdown', pressed);
			await drag(pressed, 'pointermove', item(4));
			expect(boundValue()).toBe(5);
			await drag(pressed, 'pointercancel', item(4));

			expect(boundValue()).toBe(2);
			expect(outputText()).toBe('2 of 5');
			expect(changes).toEqual([4, 5, 2]);
			expect(onChangeEnd).not.toHaveBeenCalled();
		});

		it('clears at the release of a tap of a mouse on the value', async () => {
			const ends: number[] = [];
			await render(RatingTest, { defaultValue: 3, onChangeEnd: (value) => ends.push(value) });

			const pressed = item(2);
			await drag(pressed, 'pointerdown', pressed, 0.5, 'mouse');
			expect(boundValue()).toBe(3);
			await drag(pressed, 'pointerup', pressed, 0.5, 'mouse');

			expect(boundValue()).toBe(0);
			expect(ends).toEqual([0]);
			// The mouse still rests on the item: the preview shows the clear, as before.
			expect(outputText()).toBe('No rating');
		});

		it('shows data-dragging on the root and the items from the press to the release', async () => {
			await render(RatingTest);
			const root = byTestId('root');
			const pressed = item(1);

			expect(root.hasAttribute('data-dragging')).toBe(false);
			await drag(pressed, 'pointerdown', pressed);
			expect(root.getAttribute('data-dragging')).toBe('true');
			expect(item(0).getAttribute('data-dragging')).toBe('true');
			expect(item(4).getAttribute('data-dragging')).toBe('true');

			await drag(pressed, 'pointermove', item(3));
			expect(root.getAttribute('data-dragging')).toBe('true');

			await drag(pressed, 'pointerup', item(3));
			expect(root.hasAttribute('data-dragging')).toBe(false);
			expect(item(0).hasAttribute('data-dragging')).toBe(false);
		});

		it('removes data-dragging at a pointercancel', async () => {
			await render(RatingTest);
			const pressed = item(2);

			await drag(pressed, 'pointerdown', pressed);
			expect(byTestId('root').getAttribute('data-dragging')).toBe('true');

			await drag(pressed, 'pointercancel', pressed);
			expect(byTestId('root').hasAttribute('data-dragging')).toBe(false);
			expect(pressed.hasAttribute('data-dragging')).toBe(false);
		});

		it('does not show data-dragging while disabled or read only', async () => {
			for (const props of [{ disabled: true }, { readonly: true }]) {
				const screen = await render(RatingTest, props);
				const pressed = item(1);
				await drag(pressed, 'pointerdown', pressed);
				expect(byTestId('root').hasAttribute('data-dragging')).toBe(false);
				expect(pressed.hasAttribute('data-dragging')).toBe(false);
				await drag(pressed, 'pointerup', pressed);
				screen.unmount();
			}
		});

		it('stops the gestures of the browser while interactive, and not while disabled or read only', async () => {
			// Safari older than 2025 has only the prefixed property, and the component sets both.
			const select = (element: HTMLElement) =>
				element.style.userSelect ?? element.style.getPropertyValue('-webkit-user-select');
			const screen = await render(RatingTest);
			let root = byTestId('root');
			expect(root.style.touchAction).toBe('none');
			expect(select(root)).toBe('none');
			// A desktop engine without the property drops `-webkit-touch-callout` from the style.
			if (CSS.supports('-webkit-touch-callout', 'none')) {
				expect(root.style.getPropertyValue('-webkit-touch-callout')).toBe('none');
			}
			expect(item(0).style.touchAction).toBe('none');
			screen.unmount();

			for (const props of [{ disabled: true }, { readonly: true }]) {
				const other = await render(RatingTest, props);
				root = byTestId('root');
				expect(root.style.touchAction).toBe('');
				expect(select(root)).toBe('');
				expect(root.style.getPropertyValue('-webkit-touch-callout')).toBe('');
				expect(item(0).style.touchAction).toBe('');
				// The custom properties stay.
				expect(root.style.getPropertyValue('--rating-count')).toBe('5');
				other.unmount();
			}
		});

		it('prevents the menu and the text selection of a long press, and only during the press', async () => {
			await render(RatingTest);
			const pressed = item(2);
			const after = byTestId('after');

			function dispatch(target: Element, type: string): boolean {
				const event =
					type === 'contextmenu'
						? new MouseEvent(type, { bubbles: true, cancelable: true })
						: new Event(type, { bubbles: true, cancelable: true });
				return target.dispatchEvent(event);
			}

			// No press: the page keeps its menu and its selection.
			expect(dispatch(pressed, 'contextmenu')).toBe(true);
			expect(dispatch(after, 'selectstart')).toBe(true);

			await drag(pressed, 'pointerdown', pressed);
			expect(dispatch(pressed, 'contextmenu')).toBe(false);
			// The selection of a long press starts on the text near the items.
			expect(dispatch(after, 'selectstart')).toBe(false);

			await drag(pressed, 'pointerup', pressed);
			expect(dispatch(pressed, 'contextmenu')).toBe(true);
			expect(dispatch(after, 'selectstart')).toBe(true);
		});

		it('cancels the touch moves of a drag, and only of a drag', async () => {
			await render(RatingTest);
			const root = byTestId('root');
			const pressed = item(1);

			function touchMove(): boolean {
				return pressed.dispatchEvent(createTouchMove());
			}

			expect(touchMove()).toBe(true);
			await drag(pressed, 'pointerdown', pressed);
			expect(touchMove()).toBe(false);
			await drag(pressed, 'pointerup', pressed);
			expect(touchMove()).toBe(true);
			expect(root.hasAttribute('data-dragging')).toBe(false);
		});
	});

	describe('proximity', () => {
		function proximity(index: number): string {
			return item(index).style.getPropertyValue('--rating-item-proximity');
		}

		/** The moves write the proximity in the next animation frame. */
		async function nextFrame() {
			await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
			await tick();
		}

		it('sets --rating-item-proximity on each item from the press, highest under the pointer', async () => {
			await render(RatingTest);
			const pressed = item(2);

			for (let index = 0; index < 5; index += 1) expect(proximity(index)).toBe('');
			await drag(pressed, 'pointerdown', pressed);

			expect(proximity(2)).toBe('1');
			expect(Number(proximity(1))).toBeLessThan(1);
			expect(Number(proximity(1))).toBeGreaterThan(Number(proximity(0)));
			expect(Number(proximity(3))).toBeLessThan(1);
			expect(Number(proximity(3))).toBeGreaterThan(Number(proximity(4)));
			expect(proximity(0)).not.toBe('');
		});

		it('follows the pointer during a drag, smoothly between two items', async () => {
			await render(RatingTest);
			const pressed = item(1);

			await drag(pressed, 'pointerdown', pressed);
			await drag(pressed, 'pointermove', item(3));
			await nextFrame();
			expect(proximity(3)).toBe('1');
			expect(Number(proximity(1))).toBeLessThan(Number(proximity(2)));

			// Near the edge of item 3, item 4 comes nearer, and no item is at 1.
			await drag(pressed, 'pointermove', item(3), 0.9);
			await nextFrame();
			const third = Number(proximity(3));
			const fourth = Number(proximity(4));
			expect(third).toBeLessThan(1);
			expect(third).toBeGreaterThan(fourth);
			expect(fourth).toBeGreaterThan(Number(proximity(2)));
		});

		it('removes --rating-item-proximity at the release and at a pointercancel', async () => {
			await render(RatingTest);
			const pressed = item(2);

			await drag(pressed, 'pointerdown', pressed);
			await drag(pressed, 'pointermove', item(3));
			await drag(pressed, 'pointerup', item(3));
			await nextFrame();
			for (let index = 0; index < 5; index += 1) expect(proximity(index)).toBe('');

			await drag(pressed, 'pointerdown', pressed);
			expect(proximity(2)).toBe('1');
			await drag(pressed, 'pointercancel', pressed);
			await nextFrame();
			for (let index = 0; index < 5; index += 1) expect(proximity(index)).toBe('');
		});

		it('does not set --rating-item-proximity on a hover without a press', async () => {
			await render(RatingTest);

			await drag(item(2), 'pointerenter', item(2), 0.5, 'mouse');
			await drag(item(2), 'pointermove', item(2), 0.5, 'mouse');
			await nextFrame();

			expect(byTestId('root').getAttribute('data-hovering')).toBe('true');
			for (let index = 0; index < 5; index += 1) expect(proximity(index)).toBe('');
		});

		it('does not set --rating-item-proximity while disabled or read only', async () => {
			for (const props of [{ disabled: true }, { readonly: true }]) {
				const screen = await render(RatingTest, props);
				const pressed = item(1);
				await drag(pressed, 'pointerdown', pressed);
				expect(proximity(1)).toBe('');
				await drag(pressed, 'pointerup', pressed);
				screen.unmount();
			}
		});
	});

	it('moves the value with the arrows, and carries the focus with it', async () => {
		await render(RatingTest, { defaultValue: 2 });

		await userEvent.keyboard('{Tab}{Tab}');
		expect(document.activeElement).toBe(item(1));

		await userEvent.keyboard('{ArrowRight}');
		expect(boundValue()).toBe(3);
		expect(document.activeElement).toBe(item(2));
		expect(item(2).getAttribute('data-focus-visible')).toBe('true');

		await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
		expect(boundValue()).toBe(1);
		expect(document.activeElement).toBe(item(0));

		expectFocusVisibleImpliesFocusWithin(byTestId('root'));
		expectNoFalseFocusAttributes();
	});

	it('mirrors the arrows in a right-to-left context', async () => {
		await render(RatingTest, { defaultValue: 2, dir: 'rtl' });

		await userEvent.keyboard('{Tab}{Tab}');
		await userEvent.keyboard('{ArrowLeft}');

		expect(boundValue()).toBe(3);
	});

	it('goes to the first item with Home, to the last with End, and to 0 with Delete', async () => {
		await render(RatingTest, { defaultValue: 3 });

		await userEvent.keyboard('{Tab}{Tab}');
		await userEvent.keyboard('{End}');
		expect(boundValue()).toBe(5);

		await userEvent.keyboard('{Home}');
		expect(boundValue()).toBe(1);

		await userEvent.keyboard('{Delete}');
		expect(boundValue()).toBe(0);
	});

	it('reports one end for a held key, and one for each press', async () => {
		const ends: number[] = [];
		await render(RatingTest, { defaultValue: 1, onChangeEnd: (value) => ends.push(value) });

		await userEvent.keyboard('{Tab}{Tab}');
		await userEvent.keyboard('{ArrowRight}');
		await userEvent.keyboard('{ArrowRight}');

		expect(ends).toEqual([2, 3]);
	});

	it('answers Space on the item that has the focus', async () => {
		await render(RatingTest);

		await userEvent.keyboard('{Tab}{Tab}');
		expect(document.activeElement).toBe(item(0));

		await userEvent.keyboard(' ');

		expect(boundValue()).toBe(1);
	});

	it('takes the click of a screen reader or of a voice command, which comes with no press', async () => {
		const onChange = vi.fn();
		const onChangeEnd = vi.fn();
		const screen = await render(RatingTest, { onChange, onChangeEnd });
		const third = screen.getByRole('radio', { name: '3 of 5' });

		(third.element() as HTMLElement).click();
		await expect.element(third).toHaveAttribute('aria-checked', 'true');
		expect(boundValue()).toBe(3);
		expect(onChangeEnd).toHaveBeenCalledOnce();

		// The click of a mouse comes after its press, which did the work.
		await userEvent.click(third);
		expect(boundValue()).toBe(0);
		expect(onChange).toHaveBeenCalledTimes(2);
	});

	it.each([{ readonly: true }, { disabled: true }])('refuses that click when %o', async (state) => {
		await render(RatingTest, { defaultValue: 1, ...state });

		item(2).click();
		await tick();
		expect(boundValue()).toBe(1);
	});

	it('does not go past the count when the precision does not divide it', async () => {
		await render(RatingTest, { defaultValue: 4, precision: 0.4 });

		byTestId('root').focus();
		await userEvent.keyboard('{End}');
		expect(boundValue()).toBe(4.8);
		expect(byTestId('root').getAttribute('aria-valuemax')).toBe('5');
	});

	it('is a slider at a precision below 1, with one tab stop and the text of the value', async () => {
		const screen = await render(RatingTest, { defaultValue: 2.5, precision: 0.5 });

		const slider = screen.getByRole('slider', { name: 'Quality' });
		expect(slider.element()).toBe(byTestId('root'));
		expect(byTestId('root').getAttribute('aria-valuenow')).toBe('2.5');
		expect(byTestId('root').getAttribute('aria-valuetext')).toBe('2.5 of 5');
		expect(byTestId('root').getAttribute('aria-valuemax')).toBe('5');
		expect(screen.getByRole('radio').all()).toHaveLength(0);

		await userEvent.keyboard('{Tab}{Tab}');
		expect(document.activeElement).toBe(byTestId('root'));

		await userEvent.keyboard('{ArrowRight}');
		expect(boundValue()).toBe(3);
		expect(byTestId('root').getAttribute('aria-valuenow')).toBe('3');
	});

	it('takes the focus at a press, thus the arrows answer without a Tab first', async () => {
		await render(RatingTest, { defaultValue: 3.5, precision: 0.5 });

		// A slider has one tab stop, and it is the root. Without the focus the arrows go to the
		// body, and the rating answers nothing until the reader presses Tab.
		// The centre of an item is the border of its two halves, thus this press gives the half.
		await pointer(item(2), 'pointerdown');

		expect(document.activeElement).toBe(byTestId('root'));
		expect(boundValue()).toBe(2.5);

		await userEvent.keyboard('{ArrowRight}');
		expect(boundValue()).toBe(3);
		// A press shows no focus ring.
		expectNoFalseFocusAttributes();
	});

	it('says that a radio group is read only', async () => {
		await render(RatingTest, { defaultValue: 2, readonly: true });

		expect(byTestId('root').getAttribute('role')).toBe('radiogroup');
		expect(byTestId('root').getAttribute('aria-readonly')).toBe('true');
	});

	it('says no rating at 0', async () => {
		await render(RatingTest, { defaultValue: 0, precision: 0.5 });

		expect(byTestId('output').textContent?.trim()).toBe('No rating');
		expect(byTestId('root').getAttribute('aria-valuetext')).toBe('No rating');
	});

	it('takes the text of the value and of each item from the consumer', async () => {
		await render(RatingTest, {
			defaultValue: 2,
			getValueText: (value, count) => `${value}/${count} stars`,
			getItemLabel: (value) => `${value} stars`
		});

		expect(byTestId('output').textContent?.trim()).toBe('2/5 stars');
		expect(item(1).getAttribute('aria-label')).toBe('2 stars');
	});

	it('changes nothing while disabled, and leaves the items out of the tab order', async () => {
		const onChange = vi.fn();
		await render(RatingTest, { defaultValue: 2, disabled: true, onChange });

		await pointer(item(4), 'pointerdown');
		expect(boundValue()).toBe(2);

		await userEvent.keyboard('{Tab}{Tab}');
		expect(document.activeElement).toBe(byTestId('after'));
		expect(onChange).not.toHaveBeenCalled();
		expect(byTestId('root').getAttribute('data-disabled')).toBe('true');
		expect(byTestId('root').getAttribute('aria-disabled')).toBe('true');
	});

	it('changes nothing in a disabled fieldset', async () => {
		const fieldset = mountInDisabledFieldset(RatingTest, { value: 2 });
		const press = async () => {
			await pointer(item(3), 'pointerdown');
			await pointer(item(3), 'pointerup');
			await pointer(byTestId('root'), 'pointerleave');
		};

		await press();
		item(1).focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(boundValue()).toBe(2);
		expect(outputText()).toBe('2 of 5');

		fieldset.disabled = false;
		await press();
		expect(boundValue()).toBe(4);
	});

	it('keeps the items in the tab order while readonly, and changes nothing', async () => {
		await render(RatingTest, { defaultValue: 2, readonly: true });

		await userEvent.keyboard('{Tab}{Tab}');
		expect(document.activeElement).toBe(item(1));

		await userEvent.keyboard('{ArrowRight}');
		expect(boundValue()).toBe(2);

		await pointer(item(4), 'pointerenter');
		expect(byTestId('root').hasAttribute('data-hovering')).toBe(false);
	});

	it('refuses the change in controlled mode until the parent sends the value', async () => {
		const onChange = vi.fn();
		await render(RatingTest, { value: 2, controlledValue: true, onChange });

		await pointer(item(3), 'pointerdown');

		expect(onChange).toHaveBeenCalledWith(4, expect.objectContaining({ reason: 'pointer' }));
		expect(item(1).getAttribute('aria-checked')).toBe('true');
		expect(item(3).getAttribute('aria-checked')).toBe('false');
	});

	it('marks the rating as necessary and as invalid', async () => {
		await render(RatingTest, { required: true, invalid: true });

		expect(byTestId('root').getAttribute('aria-required')).toBe('true');
		expect(byTestId('root').getAttribute('aria-invalid')).toBe('true');
		expect(byTestId('root').getAttribute('data-invalid')).toBe('true');
	});

	it('carries the value in a form, and takes the first value back at a reset', async () => {
		await render(RatingFormTest, { defaultValue: 2 });

		const hidden = () => byTestId<HTMLFormElement>('form').elements.namedItem('quality');
		expect((hidden() as HTMLInputElement).value).toBe('2');

		await pointer(item(4), 'pointerdown');
		expect((hidden() as HTMLInputElement).value).toBe('5');

		byTestId<HTMLButtonElement>('reset').click();
		await expect.poll(() => (hidden() as HTMLInputElement).value).toBe('2');
	});

	describe('required in a form', () => {
		const form = () => byTestId<HTMLFormElement>('form');
		const native = () => document.querySelector('select');
		const send = () => byTestId<HTMLButtonElement>('submit').click();
		const required = { required: true };

		it.each([
			['the first item', {}, 'item-0'],
			['the slider', { precision: 0.5 }, 'root']
		])('refuses a submit with no value, and focuses %s', async (_name, more, focused) => {
			const onsubmit = vi.fn();
			await render(RatingFormTest, { defaultValue: 0, more: { ...required, ...more }, onsubmit });
			send();
			await expect.poll(() => document.activeElement).toBe(byTestId(focused));
			expect(onsubmit).not.toHaveBeenCalled();
			await userEvent.keyboard('{ArrowRight}');
			send();
			await expect.poll(() => onsubmit).toHaveBeenCalledTimes(1);
			expect(await axeViolations()).toBe('');
		});

		it.each([
			['a value', 2, required, 'quality=2'],
			['disabled', 0, { ...required, disabled: true }, undefined],
			['readonly', 0, { ...required, readonly: true }, 'quality=0'],
			['no `required`', 0, {}, 'quality=0']
		])('does not refuse it with %s', async (_name, defaultValue, more, sent) => {
			const onsubmit = vi.fn();
			await render(RatingFormTest, { defaultValue, more, onsubmit });
			send();
			await expect.poll(() => onsubmit).toHaveBeenCalledTimes(1);
			if (sent) expect(onsubmit).toHaveBeenCalledWith(sent);
		});

		it('sends the 0 with `novalidate`', async () => {
			const onsubmit = vi.fn();
			await render(RatingFormTest, { defaultValue: 0, more: required, novalidate: true, onsubmit });
			send();
			await expect.poll(() => onsubmit).toHaveBeenCalledWith('quality=0');
		});

		it('refuses the form that it names', async () => {
			const onsubmit = vi.fn();
			const more = { ...required, form: 'rating-form' };
			await render(RatingFormTest, { defaultValue: 0, more, outside: true, onsubmit });
			send();
			await expect.poll(() => document.activeElement).toBe(byTestId('item-0'));
			expect(onsubmit).not.toHaveBeenCalled();
		});

		it('follows the reset of the form', async () => {
			await render(RatingFormTest, { defaultValue: 0, more: required });
			await pointer(item(2), 'pointerdown');
			await pointer(item(2), 'pointerup');
			expect(form().checkValidity()).toBe(true);
			form().reset();
			await wait(20);
			expect(form().checkValidity()).toBe(false);
			form().reset();
			await pointer(item(2), 'pointerdown');
			await wait(20);
			expect(form().checkValidity()).toBe(true);
		});

		it('goes back to a first value at the reset, and is valid', async () => {
			await render(RatingFormTest, { defaultValue: 2, more: required });
			byTestId('item-1').focus();
			await userEvent.keyboard('{Delete}');
			expect(form().checkValidity()).toBe(false);
			form().reset();
			await wait(20);
			expect(form().checkValidity()).toBe(true);
		});

		it(
			'is in the HTML of the server, and hydrates with no warning',
			{ timeout: 60_000 },
			async () => {
				const props = { defaultValue: 0, more: required };
				const target = document.createElement('div');
				target.innerHTML = await commands.renderOnServer(
					'src/lib/rating/root/rating-form-test.svelte',
					props
				);
				document.body.append(target);
				expect(form().checkValidity()).toBe(false);
				const warn = vi.spyOn(console, 'warn');
				const app = hydrate(RatingFormTest, { target, props });
				await tick();
				expect(warn).not.toHaveBeenCalled();
				warn.mockRestore();
				await pointer(item(2), 'pointerdown');
				expect(form().checkValidity()).toBe(true);
				await unmount(app);
				target.remove();
			}
		);

		it('has no native control when it is not required', async () => {
			await render(RatingFormTest, { defaultValue: 0 });
			expect(native()).toBeNull();
		});
	});
});

it('previews the half under the pointer after the direction changed', async () => {
	const screen = await render(RatingTest, { precision: 0.5 });
	const hover = async (fraction: number) => {
		const { left, top, width } = item(2).getBoundingClientRect();
		const init = { clientX: left + width * fraction, clientY: top + 1, pointerType: 'mouse' };
		item(2).dispatchEvent(new PointerEvent('pointerenter', init));
		await tick();
		return Number(item(2).style.getPropertyValue('--rating-item-fill'));
	};
	expect(await hover(0.25)).toBe(0.5);
	await screen.rerender({ dir: 'rtl' });
	expect(await hover(0.25)).toBe(1);
	expect(await hover(0.75)).toBe(0.5);
});

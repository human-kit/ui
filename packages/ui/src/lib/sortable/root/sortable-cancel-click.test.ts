import { tick } from 'svelte';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { server, userEvent } from 'vitest/browser';
import { createFinger, createPointer, wait } from '../../test-utils/real-input.js';
import { byTestId, center, firePointer, type PointerOptions } from '../../test-utils/sortable.js';
import type { SortableRootContext } from './context.js';
import SortableTest from './sortable-test.svelte';

/**
 * A drag that ended with the pointer still down, by `Escape` or otherwise, leaves a release to
 * come. That release must not click the item, or a button or a link in it.
 */

/** The clicks that reach the page, by what was clicked. */
let clicks: string[] = [];

function record(event: Event) {
	clicks.push(
		(event.target as Element).closest('[data-testid]')?.getAttribute('data-testid') ?? ''
	);
	// A link of the fixture must not move the test page.
	event.preventDefault();
}

beforeEach(() => {
	clicks = [];
	document.addEventListener('click', record, true);
});
afterEach(async () => {
	document.removeEventListener('click', record, true);
	// The click of a release is swallowed until the next task.
	await wait(20);
});

const settings = { withButton: true, withLink: true, touchDelay: 60 };

const escape = () =>
	window.dispatchEvent(
		new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
	);

const click = (target: Element) =>
	target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));

/** What to point at for a part: the middle of an item is its button. */
const aim = (part: string) =>
	part === 'item-a' ? byTestId(part).querySelector('span')! : byTestId(part);

/** Presses `target` and drags the item with it. */
async function lift(target: Element, options: PointerOptions) {
	const start = center(target);
	firePointer(target, 'pointerdown', start, options);
	if (options.pointerType === 'touch') await wait(90);
	firePointer(target, 'pointermove', { x: start.x, y: start.y + 20 }, options);
	await tick();
	expect(byTestId('item-a')).toHaveAttribute('data-dragging', 'true');
}

/** A release on `target`, and the click that a browser sends after it. */
function release(target: Element, options: PointerOptions) {
	firePointer(target, 'pointerup', center(target), options);
	click(target);
}

/** A whole press and release: it must still click. */
function press(target: Element, options: PointerOptions) {
	firePointer(target, 'pointerdown', center(target), options);
	release(target, options);
}

describe('Sortable, after a cancel with the pointer down', () => {
	for (const pointerType of ['mouse', 'touch', 'pen']) {
		for (const part of ['button-a', 'link-a', 'item-a']) {
			it(`does not click ${part} at the release, with a ${pointerType}`, async () => {
				await render(SortableTest, settings);
				const target = byTestId(part);
				const options = { pointerType, pointerId: 7 };
				await lift(target, options);
				escape();
				await tick();
				// The release can come much later.
				await wait(20);
				release(target, options);
				expect(clicks).toEqual([]);

				// A real next click comes in a later task.
				await wait(20);
				press(target, options);
				expect(clicks).toEqual([part]);
			});
		}
	}

	const cancels: [string, (context: SortableRootContext) => unknown][] = [
		['the window lost the focus', () => window.dispatchEvent(new FocusEvent('blur'))],
		['the application cancelled it', (context) => context.cancel()],
		['the application dropped it', (context) => context.drop()]
	];
	it.each(cancels)('does not click after %s', async (_, cancel) => {
		let context: SortableRootContext | undefined;
		await render(SortableTest, { ...settings, onContext: (value) => (context = value) });
		const button = byTestId('button-a');
		await lift(button, {});
		cancel(context!);
		await tick();
		release(button, {});
		expect(clicks).toEqual([]);
	});

	it('does not click after the root got disabled', async () => {
		const view = await render(SortableTest, settings);
		const button = byTestId('button-a');
		await lift(button, {});
		await view.rerender({ disabled: true });
		release(button, {});
		expect(clicks).toEqual([]);
	});

	it('waits for the release of the pointer of the drag, not of another one', async () => {
		await render(SortableTest, settings);
		const button = byTestId('button-a');
		const options = { pointerType: 'touch', pointerId: 7 };
		await lift(button, options);
		escape();
		firePointer(button, 'pointerup', center(button), { pointerType: 'touch', pointerId: 8 });
		release(button, options);
		expect(clicks).toEqual([]);
	});

	it('lets the click of a key or of a script through after a drop', async () => {
		await render(SortableTest, settings);
		const button = byTestId('button-a');
		await lift(button, {});
		firePointer(button, 'pointerup', center(button));
		button.click();
		expect(clicks).toEqual(['button-a']);
	});

	it('does not click when the click of the release comes late', async () => {
		await render(SortableTest, settings);
		const button = byTestId('button-a');
		const options = { pointerType: 'touch', pointerId: 7 };
		await lift(button, options);
		firePointer(button, 'pointerup', center(button), options);
		await wait(30);
		click(button);
		expect(clicks).toEqual([]);
	});

	it('takes the next press when the release never came', async () => {
		await render(SortableTest, settings);
		const button = byTestId('button-a');
		await lift(button, {});
		escape();
		// The same mouse presses again: its release is a click.
		press(button, {});
		expect(clicks).toEqual(['button-a']);
	});
});

// A real tap must be shorter than the delay of the drag, also on a slow computer. The hold must be
// shorter than the long press of the browser, after which it sends no click.
const real = { ...settings, touchDelay: 250 };
const HOLD = 320;

/** The browser makes the clicks here, thus this is Chromium only. */
describe.skipIf(server.browser !== 'chromium')('Sortable, with real input', () => {
	// The finger taps at the release, and its click comes in a later task.
	for (const [distance, name] of [
		[0, 'a finger that did not move'],
		[8, 'a finger that barely moved']
	] as const) {
		// The item itself: a finger that does not move on a control taps the control.
		it(`does not click the item at the drop of ${name}`, async () => {
			await render(SortableTest, { touchDelay: real.touchDelay });
			const finger = createFinger();
			await finger.down(aim('item-a'));
			await wait(HOLD);
			if (distance) await finger.move(0, distance, 2);
			await expect.poll(() => byTestId('item-a').dataset.dragging).toBe('true');
			await finger.up();
			await wait(150);
			expect(clicks).toEqual([]);
		});
	}

	for (const pointerType of ['mouse', 'pen'] as const) {
		for (const part of ['button-a', 'link-a', 'item-a']) {
			it(`does not click ${part} after Escape, with a ${pointerType}`, async () => {
				await render(SortableTest, real);
				const pointer = createPointer(pointerType);
				const at = center(aim(part));
				await pointer.down(at);
				await pointer.move({ x: at.x, y: at.y + 30 });
				await expect.poll(() => byTestId('item-a').dataset.dragging).toBe('true');
				await pointer.move(at);
				await userEvent.keyboard('{Escape}');
				await pointer.up(at);
				expect(clicks).toEqual([]);

				await pointer.down(at);
				await pointer.up(at);
				expect(clicks).toEqual([part]);
			});
		}
	}

	// After `Escape`, a finger that stays within the reach of a tap: the browser taps at its release.
	// From a control the finger lifts the item only with a move of more than 10px.
	for (const [part, distance] of [
		['item-a', 0],
		['item-a', 8],
		['button-a', 12],
		['link-a', 12]
	] as const) {
		it(`does not click ${part} after Escape, with a finger that moved ${distance}px`, async () => {
			// A browser moves a finger that is near a text field onto the field, which starts no
			// drag. Thus the item of its own case has no controls.
			await render(SortableTest, part === 'item-a' ? { touchDelay: real.touchDelay } : real);
			const target = aim(part);
			const finger = createFinger();
			await finger.down(target);
			await wait(HOLD);
			if (distance) await finger.move(0, distance, 2);
			await expect.poll(() => byTestId('item-a').dataset.dragging).toBe('true');
			await userEvent.keyboard('{Escape}');
			await finger.up();
			await wait(150);
			expect(clicks).toEqual([]);

			// The next tap clicks.
			await finger.down(target);
			await finger.up();
			await expect.poll(() => clicks).toEqual([part]);
		});
	}
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import OpenOnTouchTest from './open-on-touch-test.svelte';
import PickerInSheetTest from './picker-in-sheet-test.svelte';
import { getInteractionModality } from '../primitives/input-modality.js';

const segments = () => [...document.querySelectorAll<HTMLElement>('[role="spinbutton"]')];
const dialog = () => document.querySelector('[role="dialog"]');

/** The events that a browser sends for one press, with the focus that the `mousedown` gives. */
function press(target: HTMLElement, init: PointerEventInit) {
	const options = { bubbles: true, cancelable: true, composed: true, button: 0, detail: 1 };
	target.dispatchEvent(new PointerEvent('pointerdown', { ...options, ...init }));
	target.dispatchEvent(new PointerEvent('pointerup', { ...options, ...init }));
	const down = new MouseEvent('mousedown', options);
	if (target.dispatchEvent(down)) target.focus();
	target.dispatchEvent(new MouseEvent('mouseup', options));
	target.dispatchEvent(new PointerEvent('click', { ...options, ...init }));
	return down;
}
const finger = { pointerType: 'touch', width: 24, height: 24 };

afterEach(() => (document.activeElement as HTMLElement | null)?.blur());

// The first test of the page: no part has used the input modality yet, so nothing listens to it.
it('records the finger, so the panel shows no focus ring', async () => {
	await render(OpenOnTouchTest, { kind: 'date', openOnTouch: true });
	expect(getInteractionModality()).toBe('virtual');
	press(segments()[0], finger);
	expect(getInteractionModality()).toBe('pointer');
	await expect.poll(() => !!dialog()?.contains(document.activeElement)).toBe(true);
	expect(document.activeElement!.hasAttribute('data-focus-visible')).toBe(false);
});

describe.each(['date', 'range', 'time'] as const)('openOnTouch of the %s picker', (kind) => {
	it('opens the panel for a finger, and no segment gets the focus', async () => {
		const onOpenChange = vi.fn();
		await render(OpenOnTouchTest, { kind, openOnTouch: true, onOpenChange });
		const focused: EventTarget[] = [];
		const listen = (event: FocusEvent) => focused.push(event.target!);
		document.addEventListener('focusin', listen);
		press(segments().at(-1)!, finger);
		await expect.poll(dialog).not.toBeNull();
		document.removeEventListener('focusin', listen);
		expect(onOpenChange.mock.calls.map(([open, { reason }]) => [open, reason])).toEqual([
			[true, 'trigger-press']
		]);
		for (const segment of segments()) expect(focused).not.toContain(segment);
	});

	it('leaves the segment to a mouse, to a screen reader and to the keyboard', async () => {
		await render(OpenOnTouchTest, { kind, openOnTouch: true });
		for (const init of [
			{ pointerType: 'mouse', width: 1, height: 1 },
			{ pointerType: 'touch', width: 0, height: 0 }
		]) {
			press(segments()[0], init);
			expect(document.activeElement).toBe(segments()[0]);
			expect(dialog()).toBeNull();
			segments()[0].blur();
		}
		await userEvent.keyboard('{Tab}');
		await userEvent.keyboard('1');
		expect(dialog()).toBeNull();
	});

	it('does nothing after a finger that became a scroll', async () => {
		await render(OpenOnTouchTest, { kind, openOnTouch: true });
		const target = segments()[0];
		const options = { bubbles: true, cancelable: true, ...finger };
		target.dispatchEvent(new PointerEvent('pointerdown', options));
		target.dispatchEvent(new PointerEvent('pointercancel', options));
		target.click();
		expect(dialog()).toBeNull();
	});

	it.each([{ disabled: true }, { readonly: true }, { openOnTouch: false }])(
		'does not open with %o',
		async (props) => {
			await render(OpenOnTouchTest, { kind, openOnTouch: true, ...props });
			press(segments()[0], finger);
			await new Promise((resolve) => setTimeout(resolve, 50));
			expect(dialog()).toBeNull();
		}
	);
});

describe.each(['date', 'range', 'time'] as const)('the %s picker in a sheet', (kind) => {
	const trigger = () =>
		[...document.querySelectorAll('button')].find((button) => button.textContent === 'Open');
	const open = async () => {
		press(segments()[0], finger);
		await expect.poll(() => !!dialog()?.contains(document.activeElement)).toBe(true);
	};

	it.each(['Done', 'Escape', 'overlay'])('gives the focus back to the trigger: %s', async (how) => {
		await render(PickerInSheetTest, { kind });
		await open();
		// One dialog: the panel is a group in the sheet.
		expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1);
		if (how === 'Escape') await userEvent.keyboard('{Escape}');
		else {
			const target =
				how === 'Done'
					? [...document.querySelectorAll('button')].find((b) => b.textContent === 'Done')!
					: document.querySelector<HTMLElement>('[data-testid="overlay"]')!;
			press(target, finger);
		}
		await expect.poll(dialog).toBeNull();
		await expect.poll(() => document.activeElement).toBe(trigger());
	});
});

it('gives the range in progress to the calendar snippet, and Done keeps the range', async () => {
	await render(PickerInSheetTest, { kind: 'range' });
	press(segments()[0], finger);
	await expect.poll(() => !!dialog()?.contains(document.activeElement)).toBe(true);
	const state = () => document.querySelector('[data-testid="state"]')!.textContent;
	const days = [
		...document.querySelectorAll<HTMLElement>('[role="button"][data-date]:not([data-disabled])')
	];
	const [first, last] = [days[9], days[12]].map((day) => day.dataset.date!);
	expect(state()).toBe('//false');
	press(days[9], finger);
	await expect.poll(state).toMatch(new RegExp(`^${first}/.*/true$`));
	press(days[12], finger);
	await expect.poll(state).toBe(`${first}/${last}/false`);
	expect(dialog()).not.toBeNull();
	expect(document.querySelector('output')!.textContent).toBe(`${first}/${last}`);
});

it('keeps the sheet open when a finger drags a wheel past its first item', async () => {
	await render(PickerInSheetTest, { kind: 'time' });
	press(segments()[0], finger);
	await expect.poll(() => !!dialog()?.contains(document.activeElement)).toBe(true);
	const wheel = dialog()!.querySelector<HTMLElement>('[role="spinbutton"]')!;
	wheel.scrollTop = 0;
	const item = wheel.querySelector('[data-value]') ?? wheel;
	const at = (type: string, y: number) => {
		const init = { bubbles: true, cancelable: true, composed: true, pointerId: 7, isPrimary: true };
		item.dispatchEvent(
			new PointerEvent(type, {
				...init,
				...finger,
				button: type === 'pointermove' ? -1 : 0,
				buttons: type === 'pointerup' ? 0 : 1,
				clientX: 100,
				clientY: y
			})
		);
	};
	at('pointerdown', 100);
	for (let y = 120; y <= 400; y += 20) {
		at('pointermove', y);
		await new Promise((resolve) => requestAnimationFrame(resolve));
	}
	at('pointerup', 400);
	await new Promise((resolve) => setTimeout(resolve, 500));
	expect(dialog()).not.toBeNull();
});

it.each([null, { start: '2026-06-03', end: '2026-06-05' }])(
	'keeps the value before it when the range has only its start: %o',
	async (initialRange) => {
		await render(PickerInSheetTest, { kind: 'range', initialRange });
		const before = document.querySelector('output')!.textContent;
		const field = segments().map((segment) => segment.textContent);
		const open = async () => {
			press(segments()[0], finger);
			await expect.poll(() => !!dialog()?.contains(document.activeElement)).toBe(true);
		};
		const state = () => document.querySelector('[data-testid="state"]')!.textContent;
		const done = () =>
			[...document.querySelectorAll('button')].find((button) => button.textContent === 'Done')!;
		await open();
		const atOpen = state();
		press(
			document.querySelectorAll<HTMLElement>('[role="button"][data-date]:not([data-disabled])')[9],
			finger
		);
		await expect.poll(state).toMatch(/true$/);
		press(done(), finger);
		await expect.poll(dialog).toBeNull();
		expect(document.querySelector('output')!.textContent).toBe(before);
		expect(segments().map((segment) => segment.textContent)).toEqual(field);
		// The half range is gone: the sheet starts again from the value.
		await open();
		expect(state()).toBe(atOpen);
	}
);

describe('an empty time picker with a placeholder time', () => {
	const output = () => document.querySelector('output')!.textContent;
	const field = () =>
		segments()
			.filter((segment) => !segment.closest('[role="dialog"]'))
			.map((segment) => segment.textContent!.trim());
	const settle = () => new Promise((resolve) => setTimeout(resolve, 400));
	/** The item in the middle of each wheel. */
	const shown = () =>
		[...dialog()!.querySelectorAll<HTMLElement>('[role="spinbutton"]')].map((wheel) => {
			const middle = wheel.getBoundingClientRect().top + wheel.clientHeight / 2;
			return [...wheel.querySelectorAll<HTMLElement>('[data-wheel-item]')].find((item) => {
				const box = item.getBoundingClientRect();
				return box.top <= middle && box.bottom > middle;
			})?.dataset.value;
		});
	const open = async (props: { minValue?: string; onTimeChange?: () => void } = {}) => {
		await render(PickerInSheetTest, { kind: 'time', placeholderValue: '12:00', ...props });
		press(segments()[0], finger);
		await expect.poll(() => !!dialog()?.contains(document.activeElement)).toBe(true);
		await settle();
	};

	it.each(['Escape', 'overlay', 'Done'])(
		'has no value after a close with no change: %s',
		async (how) => {
			const onTimeChange = vi.fn();
			await open({ onTimeChange });
			const empty = field();
			expect(shown().slice(0, 2)).toEqual(['12', '0']);
			if (how === 'Escape') await userEvent.keyboard('{Escape}');
			else if (how === 'Done')
				press(
					[...document.querySelectorAll('button')].find((b) => b.textContent === 'Done')!,
					finger
				);
			else press(document.querySelector<HTMLElement>('[data-testid="overlay"]')!, finger);
			await expect.poll(dialog).toBeNull();
			await settle();
			expect(output()).toBe('null');
			expect(field()).toEqual(empty);
			expect(onTimeChange).not.toHaveBeenCalled();
		}
	);

	it('takes the rest of the time from the placeholder at the first change', async () => {
		await open();
		dialog()!.querySelector<HTMLElement>('[role="spinbutton"]')!.focus();
		await userEvent.keyboard('{ArrowUp}');
		await settle();
		const hour = document.querySelector('[role="dialog"] [role="spinbutton"]')!;
		expect(output()).toMatch(/^\d\d:00$/);
		expect(output()).not.toBe('12:00');
		expect(hour.getAttribute('aria-valuenow')).not.toBeNull();
	});

	it('goes back to the placeholder and to no value after a form reset', async () => {
		await open();
		dialog()!.querySelector<HTMLElement>('[role="spinbutton"]')!.focus();
		await userEvent.keyboard('{ArrowUp}');
		await settle();
		expect(output()).not.toBe('null');
		document.querySelector('form')!.reset();
		await settle();
		expect(output()).toBe('null');
		expect(shown().slice(0, 2)).toEqual(['12', '0']);
	});

	it('starts at the limit when the placeholder is out of the limits', async () => {
		await open({ minValue: '14:30' });
		expect(shown()[1]).toBe('30');
		expect(output()).toBe('null');
	});
});

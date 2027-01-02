import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { cdp, server, userEvent } from 'vitest/browser';
import DatePickerTest from '../datepicker/root/date-picker-test.svelte';
import DateRangePickerTest from '../daterangepicker/root/date-range-picker-test.svelte';
import TimePickerTest from '../timepicker/root/time-picker-test.svelte';

// A segment is `contenteditable`, and no `beforeinput` stops the text of an IME composition. The
// three pickers must give the same results.
const PICKERS = [
	{ name: 'DatePicker', component: DatePickerTest, type: 'month' },
	{ name: 'DateRangePicker', component: DateRangePickerTest, type: 'month' },
	{ name: 'TimePicker', component: TimePickerTest, type: 'hour' }
] as const;

async function setup({ component, type }: (typeof PICKERS)[number]) {
	// The three harnesses have props of their own, and none is passed.
	await render(component as typeof TimePickerTest);
	const selector = `[role="spinbutton"][data-type="${type}"]`;
	await expect.poll(() => document.querySelector(selector)).not.toBeNull();
	const segment = document.querySelector<HTMLElement>(selector)!;
	const text = segment.textContent!.trim();
	segment.focus();
	return { segment, text, selector };
}

/** Writes in the segment what a composition writes, as a browser without CDP cannot compose. */
function compose(segment: HTMLElement, data: string) {
	segment.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
	(segment.firstChild as Text).data += data;
	segment.append(data);
	segment.dispatchEvent(new InputEvent('input', { bubbles: true, data, isComposing: true }));
}

function expectUntouched({ segment, text, selector }: Awaited<ReturnType<typeof setup>>) {
	// The same element, thus the focus and the refs of the picker stay.
	expect(document.querySelector(selector)).toBe(segment);
	expect(segment.textContent!.trim()).toBe(text);
	expect(document.activeElement).toBe(segment);
}

describe.each(PICKERS)('$name segments and IME composition', (picker) => {
	it.skipIf(server.browser !== 'chromium')('does not keep the text of a composition', async () => {
		const state = await setup(picker);
		const session = cdp();
		await session.send('Input.imeSetComposition', {
			text: 'ab',
			selectionStart: 2,
			selectionEnd: 2
		});
		await session.send('Input.insertText', { text: 'ab' });
		await expect.poll(() => state.segment.textContent!.trim()).toBe(state.text);
		expectUntouched(state);
	});

	it('leaves a composition alone and takes its text out when it ends', async () => {
		const state = await setup(picker);
		compose(state.segment, 'ab');
		// A change under a composition breaks it.
		expect(state.segment.textContent).toContain('ab');
		state.segment.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }));
		await expect.poll(() => state.segment.textContent!.trim()).toBe(state.text);
		expectUntouched(state);
	});

	it('takes out text that an input event brings', async () => {
		const state = await setup(picker);
		state.segment.textContent = '99';
		state.segment.dispatchEvent(new InputEvent('input', { bubbles: true }));
		await expect.poll(() => state.segment.textContent!.trim()).toBe(state.text);
		expectUntouched(state);
	});

	it('keeps the arrows of a composition', async () => {
		const state = await setup(picker);
		for (const init of [{ isComposing: true }, { keyCode: 229 }]) {
			for (const key of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace']) {
				const event = new KeyboardEvent('keydown', {
					key,
					bubbles: true,
					cancelable: true,
					...init
				});
				state.segment.dispatchEvent(event);
				expect(event.defaultPrevented, key).toBe(false);
			}
		}
		await new Promise((resolve) => setTimeout(resolve, 50));
		expectUntouched(state);
	});

	it('shows the digits that are typed after a composition', async () => {
		const state = await setup(picker);
		compose(state.segment, 'ab');
		state.segment.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }));
		await userEvent.keyboard('{ArrowUp}');
		await expect.poll(() => state.segment.textContent!.trim()).not.toBe(state.text);
		expect(state.segment.textContent!.trim()).toMatch(/^\d{1,2}$/);
	});
});

describe.each(PICKERS)('$name segments and the digits of a script', (picker) => {
	// The digit 7 in Arabic, Persian, Devanagari, Bengali and in the full width of a Japanese keyboard.
	it.each(['٧', '۷', '७', '৭', '７'])('takes %s', async (digit) => {
		const { segment, text } = await setup(picker);
		if (server.browser === 'chromium') {
			// A hardware keyboard sends the digit as the `key`.
			await cdp().send('Input.dispatchKeyEvent', { type: 'keyDown', key: digit } as never);
			await expect.poll(() => Number(segment.textContent)).toBe(7);
			expect(document.activeElement).not.toBe(segment);
			segment.focus();
			await userEvent.keyboard('{Backspace}');
			await expect.poll(() => segment.textContent!.trim()).not.toBe(text);
		}
		// The keyboard of a phone sends only the text.
		await userEvent.keyboard(digit);
		await expect.poll(() => Number(segment.textContent)).toBe(7);
		expect(document.activeElement).not.toBe(segment);
	});
});

describe.each(PICKERS)('$name segments and the Backspace of Android', (picker) => {
	/** The key has no name there. Only the edit that the browser is about to make tells what it is. */
	async function erase(segment: HTMLElement) {
		if (server.browser === 'chromium') {
			const key = { key: 'Unidentified', windowsVirtualKeyCode: 229, commands: ['deleteBackward'] };
			await cdp().send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...key } as never);
			return;
		}
		const init = { bubbles: true, cancelable: true, inputType: 'deleteContentBackward' };
		segment.dispatchEvent(new InputEvent('beforeinput', init));
	}

	it('erases one digit for each press, then goes to the segment before', async () => {
		const { segment } = await setup(picker);
		await userEvent.keyboard('{End}');
		const shows = () => Number(segment.textContent);
		const last = shows();
		expect(last).toBeGreaterThan(9);
		await erase(segment);
		await expect.poll(shows).toBe(Math.floor(last / 10));
		await erase(segment);
		await expect.poll(() => segment.hasAttribute('data-placeholder')).toBe(true);
		expect(document.activeElement).toBe(segment);

		// The minute comes after the hour, and the day after the month.
		const next = segment.parentElement!.querySelectorAll<HTMLElement>('[role="spinbutton"]')[1];
		next.focus();
		await userEvent.keyboard('{Backspace}{Backspace}');
		await expect.poll(() => next.hasAttribute('data-placeholder')).toBe(true);
		await erase(next);
		await expect.poll(() => document.activeElement).toBe(segment);
	});
});

/**
 * One step of the keyboard of a phone: `data` is all of its composition. A browser without CDP
 * cannot compose, thus it writes what a composition writes.
 */
async function softKeyboard(segment: HTMLElement, data: string) {
	if (server.browser === 'chromium') {
		const composition = { text: data, selectionStart: data.length, selectionEnd: data.length };
		await cdp().send('Input.imeSetComposition', composition as never);
	} else {
		compose(segment, data);
	}
	await new Promise((resolve) => setTimeout(resolve, 30));
}

/** The commit of the keyboard, with the text of its composition. */
async function commit(segment: HTMLElement, data: string) {
	if (server.browser === 'chromium') {
		await cdp().send('Input.insertText', { text: data } as never);
	} else {
		segment.dispatchEvent(
			new InputEvent('beforeinput', {
				bubbles: true,
				cancelable: true,
				inputType: 'insertText',
				data
			})
		);
	}
	await new Promise((resolve) => setTimeout(resolve, 30));
}

describe.each(PICKERS)('$name segments and a keyboard that composes', (picker) => {
	// A month can show '1' and an hour '01'.
	const shows = (segment: HTMLElement) => () => Number(segment.textContent);

	it('takes each digit once, also when the keyboard commits it', async () => {
		const { segment } = await setup(picker);
		await softKeyboard(segment, '1');
		await expect.poll(shows(segment)).toBe(1);
		await commit(segment, '1');
		// Typed twice, it would be 11.
		expect(shows(segment)()).toBe(1);
		expect(document.activeElement).toBe(segment);
	});

	it('takes the last character of a composition that grows', async () => {
		const { segment } = await setup(picker);
		await softKeyboard(segment, '1');
		await softKeyboard(segment, '12');
		await expect.poll(shows(segment)).toBe(12);
	});
});

describe('the AM/PM segment and a keyboard that composes', () => {
	it('takes the letters, and no text stays', async () => {
		await render(TimePickerTest, { hourCycle: 12 });
		const selector = '[role="spinbutton"][data-type="dayPeriod"]';
		await expect.poll(() => document.querySelector(selector)).not.toBeNull();
		const segment = document.querySelector<HTMLElement>(selector)!;
		const shows = () => segment.textContent!.trim();
		segment.focus();

		await softKeyboard(segment, 'a');
		await expect.poll(shows).toBe('AM');
		await softKeyboard(segment, 'ap');
		await expect.poll(shows).toBe('PM');
		await commit(segment, 'ap');
		await expect.poll(shows).toBe('PM');
		expect(document.activeElement).toBe(segment);
	});
});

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
	render(component as typeof TimePickerTest);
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

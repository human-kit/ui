import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import RequiredPickerTest, { type RequiredPickerKind } from './required-picker-test.svelte';

// A form refuses an empty required picker, as it refuses an empty required `Select`.

const KINDS: RequiredPickerKind[] = ['date', 'date-range', 'time'];
const TYPED = { date: '03142026', 'date-range': '0314202603162026', time: '1030' };
const SENT = { date: '2026-03-14', 'date-range': '2026-03-14 2026-03-16', time: '10:30' };

const text = (id: string) => document.querySelector(`[data-testid="${id}"]`)!.textContent;
const submit = () => document.querySelector<HTMLElement>('button[type="submit"]')!;
const segments = () => [...document.querySelectorAll<HTMLElement>('[role="spinbutton"]')];
const natives = () => [...document.querySelectorAll<HTMLInputElement>('form input')];

async function refuse() {
	await userEvent.click(submit());
	await expect.poll(() => Number(text('refused'))).toBeGreaterThan(0);
	// The message opens some frames after the refusal.
	await new Promise((resolve) => setTimeout(resolve, 300));
}

// A message that a test leaves open takes the presses of the next one.
afterEach(async () => {
	for (const native of natives()) {
		native.focus();
		native.blur();
	}
	(document.activeElement as HTMLElement | null)?.blur();
	await new Promise((resolve) => setTimeout(resolve, 200));
});

describe.each(KINDS)('required %s picker', (kind) => {
	it('refuses the form while it is empty, and focuses its first segment', async () => {
		await render(RequiredPickerTest, { kind });
		await refuse();
		expect(text('submit-count')).toBe('0');
		expect(document.activeElement).toBe(segments()[0]);
	});

	it('submits at the first press after the user types a value', async () => {
		await render(RequiredPickerTest, { kind });
		await refuse();
		await userEvent.keyboard(TYPED[kind]);
		await expect.poll(() => document.querySelector('form')!.matches(':valid')).toBe(true);
		await userEvent.click(submit());
		await expect.poll(() => text('submitted')).toBe(SENT[kind]);
	});

	it('gets a press on a segment while the message is on the page', async () => {
		await render(RequiredPickerTest, { kind });
		await refuse();
		await userEvent.click(segments()[1]);
		await expect.poll(() => document.activeElement).toBe(segments()[1]);
	});

	it('removes the message when the user leaves with no correction', async () => {
		await render(RequiredPickerTest, { kind });
		await refuse();
		const first = Number(text('refused'));
		submit().focus();
		await userEvent.keyboard('{Shift}');
		// The press gets to the button, and the form refuses again.
		await userEvent.click(submit());
		await expect.poll(() => Number(text('refused'))).toBe(first * 2);
	});

	it('refuses the form with no name too', async () => {
		await render(RequiredPickerTest, { kind, named: false });
		await refuse();
		expect(text('submit-count')).toBe('0');
	});

	it.each([
		['with a value', { filled: true }],
		['when it is disabled', { disabled: true }],
		['when it is read-only', { readonly: true }],
		['when it is not required', { required: false }]
	])('does not refuse the form %s', async (_name, props) => {
		await render(RequiredPickerTest, { kind, ...props });
		await userEvent.click(submit());
		await expect.poll(() => text('submit-count')).toBe('1');
		expect(text('refused')).toBe('0');
	});

	it('tells the segments that they are required', async () => {
		await render(RequiredPickerTest, { kind });
		expect(segments().length).toBeGreaterThan(1);
		for (const segment of segments()) expect(segment.getAttribute('aria-required')).toBe('true');
	});

	it('keeps a text that something writes in the native input out of it', async () => {
		await render(RequiredPickerTest, { kind });
		const [native] = natives();
		expect(native.autocomplete).toBe('off');
		native.value = 'autofill';
		native.dispatchEvent(new Event('input', { bubbles: true }));
		expect(native.value).toBe('');
	});
});

describe('required range', () => {
	it('points at the end when only the start has a date', async () => {
		await render(RequiredPickerTest, { kind: 'date-range' });
		segments()[0].focus();
		await userEvent.keyboard('03142026');
		await refuse();
		expect(document.activeElement).toBe(segments()[3]);
	});

	it('refuses two dates that make no range', async () => {
		await render(RequiredPickerTest, { kind: 'date-range' });
		segments()[0].focus();
		await userEvent.keyboard('0316202603142026');
		await refuse();
		expect(text('submit-count')).toBe('0');
	});
});

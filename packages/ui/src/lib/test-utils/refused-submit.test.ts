import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import RefusedSubmitTest from './refused-submit-test.svelte';

// A form that refuses a submit shows a message at the first invalid control. Firefox keeps it on
// the page until that control loses the focus or gets an `input` event. A control that gives the
// focus to another element left the message there, over the button that the user presses next, and
// the message took the press. `required-picker.test.ts` has the pickers.

const count = (id: string) => document.querySelector(`[data-testid="${id}"]`)!.textContent;
const submit = () => document.querySelector<HTMLElement>('button[type="submit"]')!;
const part = (selector: string) =>
	document.querySelector<HTMLElement>(`[data-testid="control"] ${selector}`)!;
const keys = (text: string) => () => userEvent.keyboard(text);

// A message that a test leaves open takes the presses of the next one.
afterEach(async () => {
	for (const control of document.querySelectorAll<HTMLElement>('input, select')) {
		control.focus();
		control.blur();
	}
	(document.activeElement as HTMLElement | null)?.blur();
	await new Promise((resolve) => setTimeout(resolve, 200));
});

describe('one press submits after a refused submit and a correction', () => {
	it.each([
		[
			'select',
			'the keys',
			async () => {
				await userEvent.keyboard('{ArrowDown}');
				await expect.poll(() => document.querySelector('[role="option"]')).toBeTruthy();
				await userEvent.keyboard('{Enter}');
				await expect.poll(() => document.querySelector('[role="listbox"]')).toBeNull();
			}
		],
		[
			'select',
			'a press',
			async () => {
				await userEvent.click(part('[data-select-trigger]'));
				await expect.poll(() => document.querySelector('[role="option"]')).toBeTruthy();
				await userEvent.click(document.querySelector<HTMLElement>('[role="option"]')!);
				await expect.poll(() => document.querySelector('[role="listbox"]')).toBeNull();
			}
		],
		['checkbox', 'the Space key', keys(' ')],
		['checkbox', 'a press', () => userEvent.click(part('[role="checkbox"]'))],
		['switch', 'the Space key', keys(' ')],
		['switch', 'a press', () => userEvent.click(part('[role="switch"]'))],
		['radio', 'the Space key', keys(' ')],
		['radio', 'an arrow key', keys('{ArrowDown}')],
		[
			'radio',
			'a press on the last item',
			() => userEvent.click(part('[role="radio"]:last-of-type'))
		],
		['rating', 'an arrow key', keys('{ArrowRight}')],
		['rating', 'a press', () => userEvent.click(part('[role="radio"]:last-of-type'))],
		['half-rating', 'an arrow key', keys('{ArrowRight}')],
		['half-rating', 'a press', () => userEvent.click(part('[data-rating-item]:last-of-type'))],
		['pin-input', 'the keys', keys('12')],
		['combobox', 'the text', keys('Apple{ArrowDown}{Enter}')],
		[
			'combobox',
			'the keys of the list',
			async () => {
				await userEvent.keyboard('{ArrowDown}');
				await expect.poll(() => document.querySelector('[role="option"]')).toBeTruthy();
				await userEvent.keyboard('{ArrowDown}{Enter}');
				await expect.poll(() => document.querySelector('[role="listbox"]')).toBeNull();
			}
		],
		['autocomplete', 'the text', keys('a')],
		['number', 'the text', keys('4')],
		['number', 'the arrow key', keys('{ArrowUp}')],
		['number', 'a press on the button', () => userEvent.click(part('button'))]
	] as const)('%s, with %s', async (kind, _how, correct) => {
		render(RefusedSubmitTest, { kind });
		await userEvent.click(submit());
		await expect.poll(() => Number(count('refused'))).toBeGreaterThan(0);
		await expect
			.poll(() =>
				document.querySelector('[data-testid="control"]')!.contains(document.activeElement)
			)
			.toBe(true);
		// The message opens some frames after the refusal.
		await new Promise((resolve) => setTimeout(resolve, 300));

		await correct();
		await expect.poll(() => document.querySelector('form')!.matches(':valid')).toBe(true);
		await userEvent.click(submit());
		await expect.poll(() => count('submitted')).toBe('1');
	});

	it.each([
		'select',
		'checkbox',
		'switch',
		'radio',
		'rating',
		'half-rating',
		'pin-input',
		'combobox',
		'number'
	] as const)('%s: the message goes when the user leaves with no correction', async (kind) => {
		render(RefusedSubmitTest, { kind });
		await userEvent.click(submit());
		await expect.poll(() => Number(count('refused'))).toBeGreaterThan(0);
		const first = Number(count('refused'));
		await new Promise((resolve) => setTimeout(resolve, 300));

		submit().focus();
		await userEvent.keyboard('{Shift}');
		// The press gets to the button, and the form refuses again.
		await userEvent.click(submit());
		await expect.poll(() => Number(count('refused'))).toBe(first * 2);
	});

	it('does not tell the consumer about the blur that removes the message', async () => {
		const events: string[] = [];
		render(RefusedSubmitTest, { kind: 'combobox', record: (type) => events.push(type) });
		await userEvent.click(submit());
		await new Promise((resolve) => setTimeout(resolve, 300));
		expect(events).toEqual(['focus']);
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(() => document.querySelector('[role="option"]')).toBeTruthy();
		expect(events).toEqual(['focus']);
		expect(document.activeElement).toBe(part('input'));
	});

	// The `required` of a checkbox group is only for the styles, as its README tells.
	it('a checkbox group never refuses a form', async () => {
		render(RefusedSubmitTest, { kind: 'checkbox-group' });
		await userEvent.click(submit());
		await expect.poll(() => count('submitted')).toBe('1');
		expect(count('refused')).toBe('0');
	});
});

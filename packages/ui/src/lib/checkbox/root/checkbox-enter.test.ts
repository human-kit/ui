import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import CheckboxEnterTest from './checkbox-enter-test.svelte';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function pressEnter(variant: string, label: string) {
	let submitted = 0;
	await render(CheckboxEnterTest, {
		variant: variant as never,
		onSubmitted: () => (submitted += 1)
	});
	const checkbox = document.querySelector<HTMLElement>(`[role="checkbox"][aria-label="${label}"]`)!;
	checkbox.focus();
	await userEvent.keyboard('{Enter}');
	await wait(50);
	return { submitted, checkbox };
}

// A native checkbox does not toggle on Enter: the key is the implicit submission of the form.
describe('Checkbox with the Enter key in a form', () => {
	it('presses the default button of the form', async () => {
		const { submitted, checkbox } = await pressEnter('button', 'Accept terms');
		expect(submitted).toBe(1);
		expect(checkbox.getAttribute('aria-checked')).toBe('false');
	});

	it('does nothing when the default button is disabled', async () => {
		expect((await pressEnter('disabled-button', 'Accept terms')).submitted).toBe(0);
	});

	it('submits a form without a button that has one text field', async () => {
		expect((await pressEnter('one-text', 'Accept terms')).submitted).toBe(1);
	});

	it('does not submit a form without a button that has two text fields', async () => {
		expect((await pressEnter('two-texts', 'Accept terms')).submitted).toBe(0);
	});

	it('submits from a checkbox of a CheckboxGroup', async () => {
		const { submitted, checkbox } = await pressEnter('group', 'Green');
		expect(submitted).toBe(1);
		expect(checkbox.getAttribute('aria-checked')).toBe('false');
	});

	it('submits from a checkbox in a Dialog', async () => {
		const { submitted, checkbox } = await pressEnter('dialog', 'Accept terms');
		expect(submitted).toBe(1);
		expect(checkbox.getAttribute('aria-checked')).toBe('false');
	});

	it('submits from a checkbox in a ListBox row', async () => {
		const { submitted, checkbox } = await pressEnter('listbox', 'Pick one');
		expect(submitted).toBe(1);
		expect(checkbox.getAttribute('aria-checked')).toBe('false');
	});
});

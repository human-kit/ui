import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import FieldControlFileTest from './field-control-file-test.svelte';
import FieldControlTest from './field-control-test.svelte';

describe('Field.Control', () => {
	it('connects a control that is not native, and follows its value', async () => {
		await render(FieldControlTest);
		const control = page.getByTestId('control').element() as HTMLElement;
		const error = page.getByTestId('error').element();
		await userEvent.click(page.getByRole('button', { name: 'Save' }));
		expect(document.activeElement).toBe(control);
		expect(control.getAttribute('aria-invalid')).toBe('true');
		expect(control.getAttribute('aria-describedby')).toBe(error.id);
		await userEvent.click(control);
		await expect.poll(() => error.textContent?.trim()).toBe('');
		expect(control.hasAttribute('aria-invalid')).toBe(false);
	});

	it('follows a value that is a file', async () => {
		await render(FieldControlFileTest);
		const error = page.getByTestId('error').element();
		await userEvent.click(page.getByText('Choose a.exe'));
		await expect.poll(() => error.textContent?.trim()).toBe('Not a picture');
		await userEvent.click(page.getByText('Choose a.png'));
		await expect.poll(() => error.textContent?.trim()).toBe('');
	});

	it('throws with no field around it', async () => {
		const { default: FieldControl } = await import('./field-control.svelte');
		await expect(render(FieldControl, { children: (() => {}) as never })).rejects.toThrow(
			'Field.Root'
		);
	});
});

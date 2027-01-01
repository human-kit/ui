import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import FormTest from '../root/form-test.svelte';

describe('Form.Error', () => {
	it('is a live region that is there before the first error', async () => {
		const screen = await render(FormTest, { errors: {} } as never);
		const error = page.getByTestId('form-error').element();
		expect(error.getAttribute('aria-live')).toBe('polite');
		expect(error.textContent?.trim()).toBe('');
		await screen.rerender({ errors: { '': 'Try later', unknown: 'Lost' } } as never);
		expect(page.getByTestId('form-error').element()).toBe(error);
		expect(error.textContent?.trim()).toBe('Try later');
		expect(error.getAttribute('data-invalid')).toBe('true');
	});

	it('throws with no form around it', async () => {
		const { default: FormError } = await import('./form-error.svelte');
		await expect(render(FormError, {})).rejects.toThrow('Form.Root');
	});
});

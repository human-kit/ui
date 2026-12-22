import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import Fixture from '../root/stepper-test.svelte';

describe('Stepper.Content', () => {
	it('keeps the text of its fields when the user comes back', async () => {
		const { container } = render(Fixture, {
			props: { steps: [{ value: 'a', field: true }, { value: 'b' }] }
		});
		const field = container.querySelector('input')!;
		await page.getByRole('textbox').fill('kept');
		await page.getByRole('button', { name: 'Next' }).click();
		expect(field.closest('[data-stepper-content]')!.hasAttribute('hidden')).toBe(true);
		await page.getByRole('button', { name: 'Back' }).click();
		expect(container.querySelector('input')).toBe(field);
		expect(field.value).toBe('kept');
	});

	it('gives the direction of the change', async () => {
		const { container } = render(Fixture, { props: {} });
		const direction = () =>
			container
				.querySelector('[data-stepper-content]:not([hidden])')!
				.getAttribute('data-direction');
		expect(direction()).toBeNull();
		await page.getByRole('button', { name: 'Next' }).click();
		expect(direction()).toBe('next');
		await page.getByRole('button', { name: 'Back' }).click();
		expect(direction()).toBe('previous');
	});

	it('renders all of the panels from the start with `forceMount`', () => {
		const { container } = render(Fixture, { props: { forceMount: true } });
		expect(container.querySelectorAll('[data-stepper-content]')).toHaveLength(3);
		expect(container.querySelectorAll('[data-stepper-content][hidden]')).toHaveLength(2);
	});
});

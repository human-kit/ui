import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import Fixture from '../root/stepper-test.svelte';

describe('Stepper.Previous', () => {
	it('is disabled in the first step', async () => {
		await render(Fixture, { props: {} });
		const back = page.getByRole('button', { name: 'Back' });
		await expect.element(back).toBeDisabled();
		await page.getByRole('button', { name: 'Next' }).click();
		await expect.element(back).toBeEnabled();
	});
});

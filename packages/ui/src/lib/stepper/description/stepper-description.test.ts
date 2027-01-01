import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import Fixture from '../root/stepper-test.svelte';

describe('Stepper.Description', () => {
	it('describes the trigger', async () => {
		await render(Fixture, { props: {} });
		await expect
			.element(page.getByRole('button', { name: 'Account', exact: true }))
			.toHaveAccessibleDescription('Your email');
	});
});

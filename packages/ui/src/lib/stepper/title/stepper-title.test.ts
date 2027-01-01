import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import Fixture from '../root/stepper-test.svelte';

describe('Stepper.Title', () => {
	it('names the trigger and the panel', async () => {
		await render(Fixture, { props: {} });
		await expect.element(page.getByRole('button', { name: 'Account', exact: true })).toBeVisible();
		await expect.element(page.getByRole('group', { name: 'Account', exact: true })).toBeVisible();
	});
});

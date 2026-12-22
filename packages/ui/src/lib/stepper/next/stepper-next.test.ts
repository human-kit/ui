import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import Fixture from '../root/stepper-test.svelte';

describe('Stepper.Next', () => {
	it('has a different text in the last step, and is not a submit button', async () => {
		const { container } = render(Fixture, { props: { value: 'plan' } });
		const button = container.querySelector<HTMLButtonElement>('[data-stepper-next]')!;
		expect(button.type).toBe('button');
		expect(button.textContent!.trim()).toBe('Next');
		await page.getByRole('button', { name: 'Next' }).click();
		expect(button.textContent!.trim()).toBe('Finish');
		expect(button.getAttribute('data-last')).toBe('true');
	});
});

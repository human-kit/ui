import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Fixture from '../root/stepper-test.svelte';

describe('Stepper.Indicator', () => {
	it('shows a check, the number or an error', async () => {
		const { container } = await render(Fixture, {
			props: { value: 'b', steps: [{ value: 'a' }, { value: 'b' }, { value: 'c', invalid: true }] }
		});
		const [a, b, c] = container.querySelectorAll('[data-stepper-indicator]');
		expect(a.querySelector('svg')).not.toBeNull();
		expect(b.textContent!.trim()).toBe('2');
		expect(c.textContent!.trim()).toBe('!');
		expect(a.getAttribute('aria-hidden')).toBe('true');
	});
});

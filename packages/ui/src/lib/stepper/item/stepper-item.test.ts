import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { axeViolations } from '../../test-utils/axe.js';
import Fixture from '../root/stepper-test.svelte';

describe('Stepper.Item', () => {
	it('has an attribute for each state', async () => {
		const { container } = await render(Fixture, {
			props: {
				value: 'b',
				steps: [
					{ value: 'a' },
					{ value: 'b', invalid: true },
					{ value: 'c', optional: true },
					{ value: 'd', disabled: true }
				]
			}
		});
		const [a, b, c, d] = container.querySelectorAll('li');
		expect(a.getAttribute('data-state')).toBe('completed');
		expect(a.getAttribute('data-completed')).toBe('true');
		expect(b.getAttribute('data-state')).toBe('current');
		expect(b.getAttribute('data-invalid')).toBe('true');
		expect(c.getAttribute('data-optional')).toBe('true');
		expect(c.hasAttribute('data-disabled')).toBe(false);
		expect(d.getAttribute('data-disabled')).toBe('true');
	});

	it('tells the state itself when it has no trigger', async () => {
		const { container } = await render(Fixture, { props: { display: true, value: 'plan' } });
		const items = () => [...container.querySelectorAll('li')];
		expect(items().map((item) => item.getAttribute('aria-current'))).toEqual([null, 'step', null]);
		expect(items().map((item) => item.textContent!.trim().replace(/\s+/g, ' '))).toEqual([
			'Account Completed',
			'Plan',
			'Review'
		]);
		expect(await axeViolations(container)).toBe('');
	});

	it('leaves the state to its trigger', async () => {
		const { container } = await render(Fixture, { props: { value: 'plan' } });
		expect(container.querySelector('li[aria-current]')).toBeNull();
		expect(container.querySelectorAll('[aria-current="step"]')).toHaveLength(1);
	});
});

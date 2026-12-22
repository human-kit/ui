import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Fixture from '../root/stepper-test.svelte';

describe('Stepper.Item', () => {
	it('has an attribute for each state', () => {
		const { container } = render(Fixture, {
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
		expect(b.getAttribute('data-error')).toBe('true');
		expect(c.getAttribute('data-optional')).toBe('true');
		expect(c.hasAttribute('data-disabled')).toBe(false);
		expect(d.getAttribute('data-disabled')).toBe('true');
	});
});

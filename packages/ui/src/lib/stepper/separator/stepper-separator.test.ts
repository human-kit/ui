import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Fixture from '../root/stepper-test.svelte';

describe('Stepper.Separator', () => {
	it('is completed when the user is after its step', () => {
		const { container } = render(Fixture, { props: { value: 'plan' } });
		const lines = [...container.querySelectorAll('[data-stepper-separator]')];
		expect(lines.map((line) => line.getAttribute('data-state'))).toEqual([
			'completed',
			'upcoming',
			'upcoming'
		]);
		expect(lines[0].getAttribute('aria-hidden')).toBe('true');
	});
});

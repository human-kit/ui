// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import Fixture from './stepper-test.svelte';

describe('Stepper on the server', () => {
	it('renders the steps and only the panel of the first one', () => {
		const { body } = render(Fixture, { props: {} });
		expect(body.match(/data-stepper-item/g)).toHaveLength(3);
		expect(body.match(/aria-current="step"/g)).toHaveLength(1);
		expect(body.match(/data-stepper-content/g)).toHaveLength(1);
		expect(body).toContain('Panel Account');
		expect(body).toContain('aria-label="Steps"');
	});

	it('renders the state of each step for a value in the middle', () => {
		const { body } = render(Fixture, { props: { root: { defaultValue: 'plan' } } });
		const states = [...body.matchAll(/<li[^>]*data-state="(\w+)"/g)].map((match) => match[1]);
		expect(states).toEqual(['completed', 'current', 'upcoming']);
		expect(body).toContain('Panel Plan');
		expect(body).not.toContain('Panel Account');
	});

	it('renders all of the panels with `forceMount`', () => {
		const { body } = render(Fixture, { props: { forceMount: true } });
		expect(body.match(/data-stepper-content/g)).toHaveLength(3);
		expect(body.match(/<div[^>]* hidden/g)).toHaveLength(2);
	});
});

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

	it('knows all of the steps', () => {
		const { body } = render(Fixture, { props: { root: { defaultValue: 'plan' } } });
		expect(body).toMatch(/--stepper-progress: ?33\.3/);
		expect(body.replace(/\s+/g, ' ')).toContain('2/3 33%');
		expect(body.match(/data-stepper-item/g)).toHaveLength(3);
		expect(body).not.toContain('Finish');
		expect(body).toMatch(/aria-labelledby="[^"]*-title"/);
	});

	it('knows that all of the steps are completed', () => {
		const completed = ['account', 'plan', 'review'];
		const { body } = render(Fixture, { props: { value: 'review', completed } });
		expect(body).toMatch(/--stepper-progress: ?100%/);
		expect(body).toMatch(/data-stepper-root[^>]*data-complete/);
		expect(body.match(/<li[^>]*data-state="completed"/g)).toHaveLength(3);
		expect(body).toContain('Finish');
	});

	it('has no current step for a value that no step has, as in the browser', () => {
		const { body } = render(Fixture, { props: { value: 'other' } });
		expect(body.match(/<li[^>]*data-state="upcoming"/g)).toHaveLength(3);
		expect(body).not.toContain('data-stepper-content');
	});

	it('gives the state to the items when they have no trigger', () => {
		const { body } = render(Fixture, { props: { display: true, value: 'plan' } });
		expect(body.match(/<li[^>]*aria-current="step"/g)).toHaveLength(1);
		expect(body).toMatch(/<span style="[^"]*">Completed</);
	});

	it('renders all of the panels with `forceMount`', () => {
		const { body } = render(Fixture, { props: { forceMount: true } });
		expect(body.match(/data-stepper-content/g)).toHaveLength(3);
		expect(body.match(/<div[^>]* hidden/g)).toHaveLength(2);
	});
});

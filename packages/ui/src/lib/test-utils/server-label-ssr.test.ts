// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import ServerLabelTest, { LABELLED, type Labelled } from './server-label-test.svelte';

const attribute = (tag: string, name: string) => tag.match(new RegExp(` ${name}="([^"]*)"`))?.[1];

function setup(name: Labelled, props: Record<string, unknown> = {}) {
	const { body } = render(ServerLabelTest, { props: { name, ...props } });
	const tagWith = (marker: string) =>
		body.match(/<[^<>]+>/g)?.find((tag) => tag.includes(` ${marker}`)) ?? '';
	return { root: tagWith(LABELLED[name].slice(1, -1)), label: tagWith('data-testid="label-0"') };
}

describe.each(Object.keys(LABELLED) as Labelled[])('%s on the server', (name) => {
	it('has the name of its label before hydration', () => {
		const { root, label } = setup(name);
		expect(attribute(label, 'id')).toBeTruthy();
		expect(attribute(root, 'aria-labelledby')).toBe(attribute(label, 'id'));
	});

	it('keeps the name that the consumer gives', () => {
		const labelled = setup(name, { root: { 'aria-labelledby': 'outside' } }).root;
		expect(attribute(labelled, 'aria-labelledby')).toBe('outside');
		const named = setup(name, { labels: [], root: { 'aria-label': 'Own' } }).root;
		expect(attribute(named, 'aria-label')).toBe('Own');
		expect(attribute(named, 'aria-labelledby')).toBeUndefined();
	});
});

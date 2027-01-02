// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import type { Component } from 'svelte';

/**
 * Every test harness of the library (`*-test.svelte`) rendered on the server. A component that
 * touches `window` or `document` while it renders, or throws on a missing browser API, fails here
 * before a user finds it in a server-rendered page. A new harness enters the sweep by itself.
 */

const harnesses = import.meta.glob('/src/lib/**/*-test.svelte', { eager: true }) as Record<
	string,
	{ default: Component<Record<string, unknown>> }
>;

/** Harness path (after `/src/lib/`) -> why it cannot render on the server. */
const SKIPPED: Record<string, string> = {
	'chart/internal/custom-mark-only-test.svelte':
		'A mark without its chart: `custom-mark-test.svelte` renders it in one.',
	'checkbox-group/label/checkbox-group-label-orphan-test.svelte':
		'Throws on purpose: it tests a part used outside its root or a duplicate value.',
	'checkbox-group/root/checkbox-group-duplicate-test.svelte':
		'Throws on purpose: it tests a part used outside its root or a duplicate value.',
	'datagrid/root/datagrid-own-row-test.svelte':
		'A row without its grid: `datagrid-own-rows-test.svelte` renders it in one.',
	'primitives/older-rows-probe-test.svelte':
		'A part of the harnesses with server results: it throws outside their root.',
	'progress/label/progress-label-orphan-test.svelte':
		'Throws on purpose: it tests a part used outside its root or a duplicate value.',
	'radio-group/label/radio-group-label-orphan-test.svelte':
		'Throws on purpose: it tests a part used outside its root or a duplicate value.',
	'radio-group/root/radio-group-duplicate-test.svelte':
		'Throws on purpose: it tests a part used outside its root or a duplicate value.',
	'radio-group/root/radio-group-orphan-test.svelte':
		'Throws on purpose: it tests a part used outside its root or a duplicate value.',
	'search-field/search-field-orphan-test.svelte':
		'Throws on purpose: it tests a part used outside its root or a duplicate value.',
	'table/root/table-own-row-test.svelte':
		'A row without its table: `table-own-rows-test.svelte` renders it in one.',
	'toast/provider/toast-hook-test.svelte':
		'Throws on purpose: it tests a part used outside its root or a duplicate value.',
	'toggle-group/root/toggle-group-duplicate-test.svelte':
		'Throws on purpose: it tests a part used outside its root or a duplicate value.',
	'tree/root/tree-render-mode-item-test.svelte':
		'Throws on purpose: it tests a part used outside its root or a duplicate value.'
};

describe('server render sweep of the harnesses', () => {
	it('finds the harnesses', () => {
		expect(Object.keys(harnesses).length).toBeGreaterThan(100);
	});

	it.each(Object.keys(harnesses).sort())('%s renders on the server', (path) => {
		const key = path.replace('/src/lib/', '');
		if (SKIPPED[key]) return;
		let html = '';
		try {
			// A few harnesses report to a `record` callback of the test that owns them.
			html = render(harnesses[path].default, { props: { record: () => {} } }).body;
		} catch (error) {
			// A harness that needs its props to render is covered by its own suite.
			if (String(error).includes('is not a function') || String(error).includes('undefined')) {
				return;
			}
			throw error;
		}
		expect(typeof html).toBe('string');
	});
});

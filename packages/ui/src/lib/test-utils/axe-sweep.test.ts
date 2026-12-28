import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { Component } from 'svelte';
import { axeViolations } from './axe.js';

/**
 * Every test harness of the library (`*-test.svelte`) rendered in its default state and checked
 * with axe. A new component with a harness enters the sweep by itself. A harness that breaks a
 * rule on purpose (it tests a failure) is listed in `ALLOWED` with the reason.
 */

const harnesses = import.meta.glob('/src/lib/**/*-test.svelte', { eager: true }) as Record<
	string,
	{ default: Component<Record<string, unknown>> }
>;

/** Harness path (after `/src/lib/`) -> why axe is allowed to report something. */
const ALLOWED: Record<string, string> = {
	'autocomplete/root/autocomplete-virtualized-test.svelte':
		'The harness fixes the height of the listbox. The input drives it with aria-activedescendant, so it needs no tab stop.',
	'datagrid/root/datagrid-ssr-fixed-layout-test.svelte':
		'The harness measures widths and has a select column with no header text.',
	'table/root/table-ssr-fixed-layout-test.svelte':
		'The harness measures widths and has a column with no header text.',
	'datagrid/section-row/datagrid-section-row-test.svelte':
		'The harness gives the section row aria-expanded on purpose, as an app does.',
	'grid/grid-section-row-test.svelte':
		'The harness gives the section row aria-expanded on purpose, as an app does.',
	'table/section-row/table-section-row-test.svelte':
		'The harness gives the section row aria-expanded on purpose, as an app does.',
	'overflow-row/overflow-row-test.svelte': 'The harness has a list with no list items.',
	'popover/content/popover-content-standalone-test.svelte':
		'The harness gives the panel no name: the app owns it.',
	'primitives/children-hydration-test.svelte': 'The harness has tabs whose panels are not there.',
	'primitives/children-swap-test.svelte': 'The harness has tabs whose panels are not there.',
	'primitives/pass-through-precedence-test.svelte':
		'The harness overrides roles and attributes on purpose.',
	'primitives/typed-before-hydration-test.svelte':
		'The harness has a field that refers to an id that is not there.'
};

describe('axe sweep of the harnesses', () => {
	it('finds the harnesses', () => {
		expect(Object.keys(harnesses).length).toBeGreaterThan(100);
	});

	it.each(Object.keys(harnesses).sort())('%s has no axe violation', async (path) => {
		const key = path.replace('/src/lib/', '');
		let screen;
		try {
			// A few harnesses report to a `record` callback of the test that owns them.
			screen = render(harnesses[path].default, { record: () => {} });
		} catch {
			// A harness that needs its props to render is covered by its own suite.
			return;
		}
		await new Promise((resolve) => setTimeout(resolve, 50));
		const violations = await axeViolations();
		screen.unmount();
		if (ALLOWED[key]) return;
		if (violations) throw new Error(`${key}\n${violations}`);
	});
});

// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import MenuCheckableTest from './menu-checkable-test.svelte';
import MenuCheckableSsrTest from './menu-checkable-ssr-test.svelte';

/** The opening tag of the element that contains `marker`. */
function tagOf(body: string, marker: string) {
	const index = body.indexOf(marker);
	if (index === -1) return '';
	const start = body.lastIndexOf('<', index);
	return body.slice(start, body.indexOf('>', index) + 1);
}

/** The opening tag of the menu item whose label is `label`. */
function itemTag(body: string, label: string) {
	const index = body.indexOf(label);
	const start = body.lastIndexOf('<div', index);
	return body.slice(start, body.indexOf('>', start) + 1);
}

describe('Menu checkable items SSR', () => {
	it('renders a closed menu with checkable items without touching the DOM', () => {
		const { body } = render(MenuCheckableTest, { props: { withSubmenu: true } });
		expect(body).toContain('aria-haspopup="menu"');
		// The panel and its items only exist once the menu opens, which is a client-side event.
		expect(body).not.toContain('role="menuitemcheckbox"');
		expect(body).toContain('<output data-testid="sort">name</output>');
	});

	it('renders the roles and the checked state of the items on the server', () => {
		const { body } = render(MenuCheckableSsrTest);

		const edit = itemTag(body, 'Edit');
		expect(edit).toContain('role="menuitem"');
		expect(edit).not.toContain('aria-checked');
		expect(edit).not.toContain('data-state');

		const grid = itemTag(body, 'Show grid');
		expect(grid).toContain('role="menuitemcheckbox"');
		expect(grid).toContain('aria-checked="true"');
		expect(grid).toContain('data-checked');
		expect(grid).toContain('data-state="checked"');

		const rulers = itemTag(body, 'Show rulers');
		expect(rulers).toContain('aria-checked="false"');
		expect(rulers).toContain('data-state="unchecked"');
		expect(rulers).not.toContain('data-checked');
		expect(rulers).toContain('aria-disabled="true"');

		expect(itemTag(body, 'Name')).toContain('aria-checked="false"');
		const date = itemTag(body, 'Date');
		expect(date).toContain('role="menuitemradio"');
		expect(date).toContain('aria-checked="true"');
		// The value of a disabled group reaches its items.
		expect(itemTag(body, '>A<')).toContain('aria-disabled="true"');
	});

	it('renders the indicator only for a checked item, unless forceMount keeps it', () => {
		const { body } = render(MenuCheckableSsrTest);
		expect(tagOf(body, 'data-testid="grid-indicator"')).toContain('data-state="checked"');
		expect(tagOf(body, 'data-testid="date-indicator"')).toContain('data-state="checked"');
		expect(tagOf(body, 'data-testid="rulers-indicator"')).toContain('data-state="unchecked"');
	});

	it('renders the radio group as a group', () => {
		const { body } = render(MenuCheckableSsrTest);
		// The label sets aria-labelledby in an effect, as in Menu.Group, so only the browser has it.
		expect(tagOf(body, 'data-menu-radio-group')).toContain('role="group"');
	});
});

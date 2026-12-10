// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import MenuCheckableTest from './menu-checkable-test.svelte';

describe('Menu checkable items SSR', () => {
	it('renders the menu with checkable items on the server without touching the DOM', () => {
		const { body } = render(MenuCheckableTest, { props: { withSubmenu: true } });
		expect(body).toContain('aria-haspopup="menu"');
		// The panel and its items only exist once the menu opens, which is a client-side event.
		expect(body).not.toContain('role="menuitemcheckbox"');
		expect(body).toContain('<output data-testid="sort">name</output>');
	});
});

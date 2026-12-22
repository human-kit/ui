// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import MenubarTest from './menubar-test.svelte';

const triggers = (body: string) =>
	Array.from(body.matchAll(/<button[^>]*data-menubar-trigger[^>]*>/g), ([tag]) => tag);

describe('Menubar SSR', () => {
	it('renders the bar with one tab stop and no panel', () => {
		const { body } = render(MenubarTest);
		expect(body).toContain('role="menubar"');
		expect(body).toContain('aria-orientation="horizontal"');
		expect(triggers(body).map((tag) => tag.includes('tabindex="0"'))).toEqual([true, false, false]);
		expect(triggers(body)[0]).toContain('role="menuitem"');
		expect(triggers(body)[0]).toContain('aria-expanded="false"');
		expect(body).not.toContain('role="menu"');
	});

	it('gives no tab stop to a disabled bar', () => {
		const { body } = render(MenubarTest, { props: { disabled: true } });
		expect(triggers(body).some((tag) => tag.includes('tabindex="0"'))).toBe(false);
		expect(triggers(body).every((tag) => tag.includes('disabled'))).toBe(true);
	});
});

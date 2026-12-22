// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import NavigationMenuTest from './navigation-menu-test.svelte';

const panels = (body: string) =>
	Array.from(body.matchAll(/<div[^>]*data-navigation-menu-content[^>]*>/g), ([tag]) => tag);

describe('NavigationMenu SSR', () => {
	it('has the links of the closed panels in the HTML, out of view', () => {
		const { body } = render(NavigationMenuTest);
		expect(body).toContain('<nav');
		for (const href of ['#phones', '#laptops', '#about', '#jobs', '#pricing']) {
			expect(body).toContain(`href="${href}"`);
		}
		expect(panels(body).length).toBe(2);
		for (const tag of panels(body)) {
			expect(tag).toMatch(/\shidden/);
			expect(tag).toContain('display: none');
			// CSS can show a panel when there is no JavaScript, but it cannot remove `inert`.
			expect(tag).not.toMatch(/\sinert/);
			expect(tag).not.toContain('position');
		}
	});

	it('leaves the closed panels out with forceMount={false}', () => {
		const { body } = render(NavigationMenuTest, { props: { forceMount: false } });
		expect(panels(body)).toEqual([]);
		expect(body).not.toContain('#phones');
		expect(body).toContain('#pricing');
	});

	it('marks the active link', () => {
		const { body } = render(NavigationMenuTest, { props: { active: '#about' } });
		expect(body.match(/aria-current="page"/g)?.length).toBe(1);
	});
});

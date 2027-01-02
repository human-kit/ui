import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page as browserPage } from 'vitest/browser';
import Sidebar from './sidebar.svelte';
import { setPage } from '../../test-stubs/app-state.svelte.js';
import { NEW_SINCE, type NavGroup } from '../../nav.js';

const NAV: NavGroup[] = [
	{
		label: 'Form',
		items: [
			{ slug: 'button', title: 'Button' },
			{ slug: 'input', title: 'Input' }
		]
	},
	{ label: 'Overlays', items: [{ slug: 'dialog', title: 'Dialog' }] }
];

function links(): HTMLAnchorElement[] {
	return [...document.querySelectorAll('nav a')] as HTMLAnchorElement[];
}

describe('Sidebar', () => {
	it('renders every group label and item link', async () => {
		setPage({ pathname: '/docs/button' });
		await render(Sidebar, { props: { nav: NAV } });
		const text = document.body.textContent ?? '';
		expect(text).toContain('Form');
		expect(text).toContain('Overlays');
		const titles = links().map((a) => a.textContent?.trim());
		expect(titles).toEqual(['Button', 'Input', 'Dialog']);
	});

	it('marks the item matching the current route as the active page', async () => {
		setPage({ pathname: '/docs/dialog' });
		await render(Sidebar, { props: { nav: NAV } });
		const active = links().filter((a) => a.getAttribute('aria-current') === 'page');
		expect(active).toHaveLength(1);
		expect(active[0].textContent?.trim()).toBe('Dialog');
	});

	it('shows the "New" badge only on the items that are new', async () => {
		setPage({ pathname: '/docs/button' });
		const items = [
			{ slug: 'carousel', title: 'Carousel', since: NEW_SINCE },
			{ slug: 'dialog', title: 'Dialog', since: '0.0.1' },
			{ slug: 'button', title: 'Button' }
		];
		await render(Sidebar, { props: { nav: [{ label: 'Structure', items }] } });
		// The exact name: a screen reader must hear two words, not "CarouselNew".
		await expect
			.element(browserPage.getByRole('link', { name: 'Carousel New', exact: true }))
			.toBeVisible();
		expect(links().map((a) => a.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
			'Carousel New',
			'Dialog',
			'Button'
		]);
	});
});

import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import TabsIndicatorTest from './tabs-indicator-test.svelte';

// The indicator is drawn as the docs tell: absolute, at the top left corner of the list, and
// moved with the variables. Then it must lie on the active tab, whatever the box of the list is.

const BORDER = 'border-style: solid; border-width: 3px 5px 7px 9px;';
const byTestId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
const tab = (name: string) =>
	[...document.querySelectorAll<HTMLElement>('[role="tab"]')].find((e) => e.textContent === name)!;

/** The largest distance between an edge of the indicator and the same edge of the tab. */
function distance(name: string) {
	const a = byTestId('indicator').getBoundingClientRect();
	const b = tab(name).getBoundingClientRect();
	return Math.max(
		Math.abs(a.left - b.left),
		Math.abs(a.top - b.top),
		Math.abs(a.right - b.right),
		Math.abs(a.bottom - b.bottom)
	);
}

describe('Tabs.Indicator on a list with a border', () => {
	it.each([
		['no border', { listStyle: 'padding: 4px' }],
		['a border', { listStyle: `${BORDER} padding: 4px` }],
		['a border, right to left', { listStyle: BORDER, dir: 'rtl' as const }],
		['a border, vertical', { listStyle: BORDER, orientation: 'vertical' as const }],
		[
			'a border, vertical, right to left',
			{ listStyle: BORDER, orientation: 'vertical' as const, dir: 'rtl' as const }
		]
	])('lies on the active tab: %s', async (_name, props) => {
		await render(TabsIndicatorTest, props);
		await expect.poll(() => distance('two')).toBeLessThan(0.5);

		tab('four').click();
		await expect.poll(() => distance('four')).toBeLessThan(0.5);
	});

	it.each([
		['horizontal', { dir: 'ltr' as const }, { left: 60 }],
		['horizontal, right to left', { dir: 'rtl' as const }, { left: -60 }],
		['vertical', { orientation: 'vertical' as const }, { top: 40 }],
		// The scrollbar is at the left here in some browsers, and it moves the origin too.
		[
			'vertical, right to left',
			{ orientation: 'vertical' as const, dir: 'rtl' as const },
			{ top: 40 }
		]
	])('lies on the active tab of a list that scrolls: %s', async (_name, props, scroll) => {
		await render(TabsIndicatorTest, {
			...props,
			listStyle: `${BORDER} width: 200px; height: 90px; overflow: auto;`
		});
		const list = byTestId('list');
		list.scrollBy({ ...scroll, behavior: 'instant' });
		await expect.poll(() => Math.abs(list.scrollLeft) + list.scrollTop).toBeGreaterThan(20);
		await expect.poll(() => distance('two')).toBeLessThan(0.5);
	});
});

it('follows a direction that changes, with the same sizes', async () => {
	const screen = await render(TabsIndicatorTest, { listStyle: BORDER });
	await expect.poll(() => distance('two')).toBeLessThan(0.5);
	await screen.rerender({ dir: 'rtl' });
	await expect.poll(() => distance('two')).toBeLessThan(0.5);
});

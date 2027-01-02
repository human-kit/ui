import { expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import TabsIndicatorTest from './tabs-indicator-test.svelte';

const byTestId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
const tab = (name: string) =>
	[...document.querySelectorAll<HTMLElement>('[role="tab"]')].find((e) => e.textContent === name)!;

it('has the box of a tab at rest, when the tab is chosen while a press has it scaled', async () => {
	await render(TabsIndicatorTest);
	const indicator = byTestId('indicator');
	await expect.poll(() => indicator.style.getPropertyValue('--active-tab-width')).toBe('80px');
	const left = () => parseFloat(indicator.style.getPropertyValue('--active-tab-left'));
	const before = left();

	tab('four').style.scale = '0.8';
	tab('four').click();
	await expect.poll(left).toBeGreaterThan(before);
	tab('four').style.scale = '';

	const a = indicator.getBoundingClientRect();
	const b = tab('four').getBoundingClientRect();
	expect([a.x, a.y, a.width, a.height]).toEqual([b.x, b.y, b.width, b.height]);
});

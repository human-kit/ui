import { describe, it, expect, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ViewportTest from './datagrid-body-viewport-test.svelte';

const wrapper = () => document.querySelector<HTMLElement>('[data-testid="wrapper"]')!;
const body = () => document.querySelector<HTMLElement>('[data-datagrid-body]')!;
const row = (id: number) => document.querySelector<HTMLElement>(`[data-item-id="${id}"]`);
const mounted = () => document.querySelectorAll('[data-item-id]').length;

/** The rows that the user sees between two heights of the window. `null` is an empty space. */
function rowsBetween(top: number, bottom: number) {
	const x = body().getBoundingClientRect().left + 20;
	const ids: (string | null)[] = [];
	for (let y = top + 4; y < bottom - 1; y += 16) {
		const seen = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-item-id]');
		ids.push(seen?.dataset.itemId ?? null);
	}
	return ids;
}

const scrolled = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));

afterEach(() => window.scrollTo(0, 0));

describe('DataGrid.Body virtualizer viewport', () => {
	it('shows the rows after content in the same scroller', async () => {
		await render(ViewportTest, { wrapper: 'height: 320px; overflow: auto;', around: 3000 });
		wrapper().scrollTop +=
			body().getBoundingClientRect().top - wrapper().getBoundingClientRect().top;
		await scrolled();

		const { top, bottom } = wrapper().getBoundingClientRect();
		await expect.poll(() => rowsBetween(top, bottom)).not.toContain(null);
		expect(rowsBetween(top, bottom)[0]).toBe('0');
		expect(mounted()).toBeLessThan(40);
	});

	it.each([
		['with no scroller around the grid', ''],
		// `overflow-x: auto` also makes `overflow-y` `auto`, and this element never scrolls down.
		['with a wrapper that only scrolls sideways', 'overflow-x: auto;']
	])('shows the rows when the page scrolls, %s', async (_, style) => {
		await render(ViewportTest, { wrapper: style, around: 500 });
		expect(mounted()).toBeLessThan(80);

		for (const index of [1000, 1960, 300]) {
			window.scrollTo(0, body().getBoundingClientRect().top + window.scrollY + index * 32 - 200);
			await scrolled();
			await expect.poll(() => rowsBetween(210, 340)).not.toContain(null);
			expect(rowsBetween(200, 220)[0]).toBe(String(index));
		}
		expect(mounted()).toBeLessThan(80);
	});

	it('scrolls the page for a key that moves past the rows in the DOM', async () => {
		await render(ViewportTest, { around: 500 });
		await userEvent.click(row(0)!.firstElementChild!);

		await userEvent.keyboard('{End}');
		await expect.poll(() => document.activeElement).toBe(row(1999));
		const rect = row(1999)!.getBoundingClientRect();
		expect(rect.top).toBeGreaterThan(0);
		expect(rect.bottom).toBeLessThanOrEqual(window.innerHeight);

		await userEvent.keyboard('{Home}');
		await expect.poll(() => document.activeElement).toBe(row(0));
	});

	it('moves the focus to the last row in a scroller with a smooth scroll', async () => {
		await render(ViewportTest, {
			wrapper: 'height: 320px; overflow: auto; scroll-behavior: smooth;'
		});
		await userEvent.click(row(0)!.firstElementChild!);

		await userEvent.keyboard('{End}');
		await expect.poll(() => document.activeElement).toBe(row(1999));
	});

	it('shows the last row that is only in part in view, with no overscan', async () => {
		await render(ViewportTest, { wrapper: 'height: 320px; overflow: auto;', overscan: 0 });
		wrapper().scrollTop = 200 * 32 + 16;
		await scrolled();

		const { top, bottom } = wrapper().getBoundingClientRect();
		await expect.poll(() => rowsBetween(top, bottom)).not.toContain(null);
	});

	it('shows the rows of a scaled scroller', async () => {
		await render(ViewportTest, {
			wrapper: 'height: 320px; overflow: auto; transform: scale(0.5); transform-origin: 0 0;'
		});
		wrapper().scrollTop = 1000 * 32;
		await scrolled();

		const { top, bottom } = wrapper().getBoundingClientRect();
		await expect.poll(() => rowsBetween(top, bottom)).not.toContain(null);
	});
});

import { describe, it, expect, vi, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ManyRowsTest from './datagrid-many-rows-test.svelte';

const get = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;

afterEach(() => vi.restoreAllMocks());

/** How many times the browser has to answer with a layout or a style while the grid mounts. */
async function readsOfMount(extraColumns: number) {
	const rects = vi.spyOn(Element.prototype, 'getBoundingClientRect');
	const styles = vi.spyOn(window, 'getComputedStyle');
	const screen = await render(ManyRowsTest, { extraColumns, resizer: true });
	await new Promise((resolve) => setTimeout(resolve, 100));
	const reads = rects.mock.calls.length + styles.mock.calls.length;
	vi.restoreAllMocks();
	await screen.unmount();
	return reads;
}

describe('DataGrid with many columns', () => {
	it('reads the layout no more often with more columns', async () => {
		const few = await readsOfMount(0);
		const many = await readsOfMount(40);
		expect(many).toBe(few);
	});

	it('tells each resize handle the width of its column', async () => {
		await render(ManyRowsTest, { extraColumns: 4, resizer: true });
		for (const id of ['name', 'note', 'extra-3']) {
			const width = () => Number(get(`resizer-${id}`).getAttribute('aria-valuenow'));
			await expect
				.poll(() => Math.abs(width() - get(`header-${id}`).getBoundingClientRect().width))
				.toBeLessThanOrEqual(1);
		}
	});

	it('follows the arrow keys past a column that left, in every row', async () => {
		const screen = await render(ManyRowsTest, { extraColumns: 2 });
		await userEvent.click(get('row-2').children[7]);
		expect(document.activeElement?.textContent).toBe('extra-1 2');

		await screen.rerender({ extraColumns: 1 });
		await expect.poll(() => document.activeElement?.textContent).toBe('extra-0 2');
		await userEvent.keyboard('{ArrowUp}{ArrowLeft}');
		expect(document.activeElement?.textContent).toBe('note 1');
		expect(document.activeElement?.getAttribute('aria-colindex')).toBe('6');
	});
});

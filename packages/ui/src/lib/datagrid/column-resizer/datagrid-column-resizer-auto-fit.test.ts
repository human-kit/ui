import { describe, it, expect } from 'vitest';
import { mount, unmount } from 'svelte';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ManyRowsTest from '../root/datagrid-many-rows-test.svelte';

describe('DataGrid.ColumnResizer automatic width', () => {
	it('lays out the page one time for all the rows of the column', async () => {
		await render(ManyRowsTest, { count: 100, resizer: true });
		const handle = document.querySelector<HTMLElement>('[data-testid="resizer-name"]')!;
		const records: MutationRecord[] = [];
		const observer = new MutationObserver((list) => records.push(...list));
		observer.observe(document.body, { childList: true });

		handle.focus();
		await userEvent.keyboard('{Enter}{End}');
		records.push(...observer.takeRecords());
		observer.disconnect();

		// The copies of the header cell and of the 100 body cells go in before the first one goes out.
		const firstRemoval = records.findIndex((record) => record.removedNodes.length > 0);
		const added = records
			.slice(0, firstRemoval)
			.reduce((total, record) => total + record.addedNodes.length, 0);
		expect(added).toBe(101);
		// And no copy stays in the page.
		const left = records.flatMap((record) => [...record.addedNodes]);
		expect(left.filter((node) => node.isConnected)).toEqual([]);
	});

	it('measures with the styles of a shadow root', async () => {
		const host = document.body.appendChild(document.createElement('div'));
		const root = host.attachShadow({ mode: 'open' });
		const style = root.appendChild(document.createElement('style'));
		style.textContent = '::after { content: "a long text that only a style of this root adds"; }';
		const target = root.appendChild(document.createElement('div'));
		const component = mount(ManyRowsTest, { target, props: { resizer: true } });
		try {
			const get = (id: string) => root.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
			await expect.poll(() => get('header-name')?.getBoundingClientRect().width).toBeGreaterThan(0);

			get('resizer-name').focus();
			await userEvent.keyboard('{Enter}{End}{Enter}');
			await expect
				.poll(() => get('header-name').getBoundingClientRect().width)
				.toBeGreaterThan(220);
		} finally {
			void unmount(component);
			host.remove();
		}
	});
});

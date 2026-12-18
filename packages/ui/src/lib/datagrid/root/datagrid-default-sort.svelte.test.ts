import { flushSync, hydrate, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';

import DataGridDefaultSort from './datagrid-default-sort-test.svelte';

const FIXTURE = 'src/lib/datagrid/root/datagrid-default-sort-test.svelte';
const DESCRIPTOR = { column: 'name', direction: 'descending' } as const;

let target: HTMLElement | null = null;
let app: ReturnType<typeof mount> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = null;
	target = null;
});

function sortState(page: HTMLElement) {
	return Array.from(page.querySelectorAll<HTMLElement>('[role="columnheader"]'), (header) =>
		header.getAttribute('aria-sort')
	);
}

/** The text of the polite live region that announces sort changes. */
function announcement() {
	return document.querySelector('[role="status"]')?.textContent ?? '';
}

function nextFrame() {
	return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

describe('DataGrid.Root defaultSortDescriptor', () => {
	it('keeps the default sort after a client mount', async () => {
		const onSortChange = vi.fn();
		target = document.createElement('div');
		document.body.append(target);
		app = mount(DataGridDefaultSort, {
			target,
			props: { defaultSortDescriptor: DESCRIPTOR, onSortChange }
		});
		flushSync();
		await nextFrame();

		expect(sortState(target)).toEqual(['descending', null]);
		// The default is the initial state, not a change the user made.
		expect(onSortChange).not.toHaveBeenCalled();
		// Nothing changed, so nothing is announced.
		expect(announcement()).toBe('');
	});

	it('keeps the default sort across hydration', async () => {
		const onSortChange = vi.fn();
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE, {
			defaultSortDescriptor: DESCRIPTOR
		});
		document.body.append(target);
		// The server writes the sort on the sorted column, and only there.
		expect(sortState(target)).toEqual(['descending', null]);

		const changes: string[] = [];
		const observer = new MutationObserver((records) => {
			for (const record of records) changes.push(record.attributeName ?? '');
		});
		observer.observe(target, { attributes: true, subtree: true, attributeFilter: ['aria-sort'] });

		app = hydrate(DataGridDefaultSort, {
			target,
			props: { defaultSortDescriptor: DESCRIPTOR, onSortChange }
		});
		flushSync();
		await nextFrame();

		observer.disconnect();

		expect(sortState(target)).toEqual(['descending', null]);
		expect(changes).toEqual([]);
		expect(onSortChange).not.toHaveBeenCalled();
		// Nothing changed, so nothing is announced.
		expect(announcement()).toBe('');
	});

	it('announces nothing on mount without a sort', async () => {
		target = document.createElement('div');
		document.body.append(target);
		app = mount(DataGridDefaultSort, { target, props: {} });
		flushSync();
		await nextFrame();

		expect(sortState(target)).toEqual([null, null]);
		expect(announcement()).toBe('');
	});
});

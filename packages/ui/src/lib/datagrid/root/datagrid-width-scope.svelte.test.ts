import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { commands } from 'vitest/browser';

import DataGridWidthScope from './datagrid-width-scope-test.svelte';

const FIXTURE = 'src/lib/datagrid/root/datagrid-width-scope-test.svelte';

const EXPECTED = {
	'left-a': 150,
	'left-b': 250,
	'right-a': 110,
	'right-b': 130,
	'inner-a': 70,
	'inner-b': 90
};

function widths(page: ParentNode) {
	const out: Record<string, number> = {};
	for (const header of page.querySelectorAll<HTMLElement>('[data-h]')) {
		out[header.dataset.h!] = Math.round(header.getBoundingClientRect().width);
	}
	// The body cells follow their header, in every table.
	for (const cell of page.querySelectorAll<HTMLElement>('[data-c]')) {
		const key = cell.dataset.c!;
		if (key === 'left-a') continue; // holds the nested table: it is wider than its column
		out[`cell-${key}`] = Math.round(cell.getBoundingClientRect().width);
	}
	return out;
}

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = null;
	target = null;
});

describe('DataGrid.Root column widths are scoped to their table', () => {
	it('keeps the widths of two tables side by side and of one nested in a cell', async () => {
		const screen = await render(DataGridWidthScope);
		const measured = widths(screen.container);

		for (const [key, width] of Object.entries(EXPECTED)) expect(measured[key]).toBe(width);
		expect(measured['cell-left-b']).toBe(250);
		expect(measured['cell-right-a']).toBe(110);
		expect(measured['cell-right-b']).toBe(130);
	});

	it('gives every table an id of its own', async () => {
		const screen = await render(DataGridWidthScope);
		const keys = new Set(
			[...screen.container.querySelectorAll<HTMLElement>('[data-h]')].map(
				(h) => h.getAttribute('data-column-token')!.split(':')[0]
			)
		);
		expect(keys.size).toBe(3);
	});

	it('keeps the same widths from the server through hydration', async () => {
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE);
		document.body.append(target);
		const served = widths(target);
		for (const [key, width] of Object.entries(EXPECTED)) expect(served[key]).toBe(width);

		app = hydrate(DataGridWidthScope, { target });
		flushSync();
		await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

		expect(widths(target)).toEqual(served);
	});
});

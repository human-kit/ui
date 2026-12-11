import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { commands } from 'vitest/browser';

import TableFixedLayout from './table-ssr-fixed-layout-test.svelte';

const FIXTURE = 'src/lib/table/root/table-ssr-fixed-layout-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = null;
	target = null;
});

/** The table's width and the width of each header cell, in whole px. */
function layout(page: HTMLElement) {
	const table = page.querySelector<HTMLElement>('table[role="grid"]');
	const headers = page.querySelectorAll<HTMLElement>('th[data-column]');
	return {
		table: Math.round(table?.getBoundingClientRect().width ?? 0),
		columns: Object.fromEntries(
			Array.from(headers, (header) => [
				header.dataset.column,
				Math.round(header.getBoundingClientRect().width)
			])
		)
	};
}

function nextFrame() {
	return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

async function servedThenHydrated(width: number) {
	target = document.createElement('div');
	target.innerHTML = await commands.renderOnServer(FIXTURE, { width });
	document.body.append(target);
	const served = layout(target);

	app = hydrate(TableFixedLayout, { target, props: { width } });
	flushSync();
	await nextFrame();
	return { served, hydrated: layout(target) };
}

describe('Table.Root fixed layout across hydration', () => {
	it('keeps the server widths when the text is wider than the box', async () => {
		const { served, hydrated } = await servedThenHydrated(300);
		// The fixed layout holds the table to its box: the text does not widen it.
		expect(served.table).toBe(300);
		expect(served.columns.select).toBe(24);
		expect(hydrated).toEqual(served);
	});

	it('keeps the server widths when the px columns leave room in the box', async () => {
		const { served, hydrated } = await servedThenHydrated(900);
		expect(served.table).toBe(900);
		expect(served.columns.select).toBe(24);
		expect(hydrated).toEqual(served);
	});
});

import { flushSync, hydrate, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { commands } from 'vitest/browser';

import DataGridFill from './datagrid-ssr-fill-test.svelte';

const FIXTURE = 'src/lib/datagrid/root/datagrid-ssr-fill-test.svelte';

type Props = Record<string, unknown>;

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | ReturnType<typeof mount> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = null;
	target = null;
});

/** The width of each header cell and each body cell, in whole px. */
function columnWidths(page: HTMLElement) {
	const widths = (selector: string) =>
		Object.fromEntries(
			Array.from(page.querySelectorAll<HTMLElement>(selector), (cell) => [
				cell.dataset.column,
				Math.round(cell.getBoundingClientRect().width)
			])
		);
	return {
		header: widths('[role="columnheader"][data-column]'),
		body: widths('[role="gridcell"][data-column], [role="rowheader"][data-column]')
	};
}

function nextFrame() {
	return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

/**
 * Serves the fixture, then hydrates it. Returns the layout and the width rules the server
 * wrote, the same after the first synchronous client pass and after the first frames, and
 * whether hydration rewrote the text of the rules.
 */
async function serveThenHydrate(props: Props) {
	target = document.createElement('div');
	const html = await commands.renderOnServer(FIXTURE, props);
	target.innerHTML = html;
	document.body.append(target);

	const sheet = target.querySelector<HTMLStyleElement>('[role="grid"] > style');
	if (!sheet) throw new Error('The grid has no width rules.');
	const served = { layout: columnWidths(target), rules: sheet.textContent };

	let rulesRewritten = false;
	const observer = new MutationObserver((records) => {
		if (records.some((record) => record.type === 'characterData')) rulesRewritten = true;
	});
	observer.observe(sheet, { characterData: true, subtree: true });

	app = hydrate(DataGridFill, { target, props });
	flushSync();
	const firstPass = { layout: columnWidths(target), rules: sheet.textContent };
	await nextFrame();
	const settled = { layout: columnWidths(target), rules: sheet.textContent };
	observer.disconnect();

	return { html, served, firstPass, settled, rulesRewritten };
}

function both(widths: Record<string, number>) {
	return { header: widths, body: widths };
}

describe('DataGrid.Root fill column across hydration', () => {
	it('serves the final widths of px columns and an fr column', async () => {
		const { html, served, firstPass, settled, rulesRewritten } = await serveThenHydrate({
			fill: '1fr'
		});

		// The declared widths are in the server's rules, and the fr column fills the rest in CSS.
		expect(html).toContain('width:140px;');
		expect(html).toContain('width:120px;');
		expect(html).toContain('width:96px;');
		expect(html).toContain('width:calc((100% - 356px));min-width:120px;');
		expect(served.layout).toEqual(both({ name: 140, status: 120, amount: 96, notes: 444 }));

		expect(firstPass).toEqual(served);
		expect(settled).toEqual(served);
		expect(rulesRewritten).toBe(false);
	});

	it('serves the final widths of an implicit fill column next to resizers', async () => {
		const { html, served, firstPass, settled, rulesRewritten } = await serveThenHydrate({
			fill: null,
			resizable: true
		});

		// The fill column's resizer has no measured width on the server: it reports the floor.
		const page = document.createElement('div');
		page.innerHTML = html;
		const resizer = page.querySelector('[data-column="notes"] [role="separator"]');
		expect(resizer?.getAttribute('aria-valuenow')).toBe('120');
		expect(resizer?.getAttribute('aria-valuetext')).toBe('120px wide');

		expect(served.layout).toEqual(both({ name: 140, status: 120, amount: 96, notes: 444 }));
		expect(firstPass).toEqual(served);
		expect(settled).toEqual(served);
		expect(rulesRewritten).toBe(false);
	});

	it('serves persisted widths and keeps them after hydration', async () => {
		const { html, served, firstPass, settled, rulesRewritten } = await serveThenHydrate({
			fill: '1fr',
			resizable: true,
			defaultColumnWidths: [['name', 200]]
		});

		// A partial list of widths is a floor for the grid, never its width.
		expect(html).not.toMatch(/role="grid"[^>]*style="[^"]*(?<!-)width: 200px/);
		expect(served.layout).toEqual(both({ name: 200, status: 120, amount: 96, notes: 384 }));
		expect(firstPass).toEqual(served);
		expect(settled).toEqual(served);
		expect(rulesRewritten).toBe(false);
	});

	it('keeps the fr column at its floor in a box too narrow for it', async () => {
		const { served, firstPass, settled } = await serveThenHydrate({ fill: '1fr', width: 300 });

		expect(served.layout).toEqual(both({ name: 140, status: 120, amount: 96, notes: 120 }));
		expect(firstPass.layout).toEqual(served.layout);
		expect(settled.layout).toEqual(served.layout);
	});

	it('keeps defaultColumnWidths after a client mount', async () => {
		target = document.createElement('div');
		document.body.append(target);
		app = mount(DataGridFill, {
			target,
			props: { fill: '1fr', resizable: true, defaultColumnWidths: [['name', 200]] }
		});
		flushSync();
		await nextFrame();

		expect(columnWidths(target)).toEqual(both({ name: 200, status: 120, amount: 96, notes: 384 }));
	});
});

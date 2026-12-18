import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { commands } from 'vitest/browser';

import TableFill from './table-ssr-fill-test.svelte';

const FIXTURE = 'src/lib/table/root/table-ssr-fill-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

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
	return { header: widths('th[data-column]'), body: widths('td[data-column]') };
}

function nextFrame() {
	return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

async function serveThenHydrate(props: Record<string, unknown>) {
	target = document.createElement('div');
	const html = await commands.renderOnServer(FIXTURE, props);
	target.innerHTML = html;
	document.body.append(target);
	const served = columnWidths(target);

	app = hydrate(TableFill, { target, props });
	flushSync();
	const firstPass = columnWidths(target);
	await nextFrame();
	return { html, served, firstPass, settled: columnWidths(target) };
}

function both(widths: Record<string, number>) {
	return { header: widths, body: widths };
}

// The table's own border spacing takes 10px of the 800px box.
describe('Table.Root fill column across hydration', () => {
	it('serves the final widths of px columns and an fr column', async () => {
		const { html, served, firstPass, settled } = await serveThenHydrate({ fill: '1fr' });

		expect(html).toContain('width: 140px;');
		expect(html).toContain('width: 120px;');
		expect(html).toContain('width: 96px;');
		expect(html).toContain('width: calc((100% - 356px));');
		expect(served).toEqual(both({ name: 140, status: 120, amount: 96, notes: 434 }));
		expect(firstPass).toEqual(served);
		expect(settled).toEqual(served);
	});

	it('serves the final widths of an implicit fill column next to resizers', async () => {
		const { html, served, firstPass, settled } = await serveThenHydrate({
			fill: null,
			resizable: true
		});

		// The fill column's resizer has no measured width on the server: it reports the floor.
		const page = document.createElement('div');
		page.innerHTML = html;
		const resizer = page.querySelector('[data-column="notes"] [role="separator"]');
		expect(resizer?.getAttribute('aria-valuenow')).toBe('120');
		expect(resizer?.getAttribute('aria-valuetext')).toBe('120px wide');

		expect(served).toEqual(both({ name: 140, status: 120, amount: 96, notes: 434 }));
		expect(firstPass).toEqual(served);
		expect(settled).toEqual(served);
	});

	it('serves persisted widths and keeps them after hydration', async () => {
		const { served, firstPass, settled } = await serveThenHydrate({
			fill: '1fr',
			resizable: true,
			defaultColumnWidths: [['name', 200]]
		});

		expect(served).toEqual(both({ name: 200, status: 120, amount: 96, notes: 374 }));
		expect(firstPass).toEqual(served);
		expect(settled).toEqual(served);
	});
});

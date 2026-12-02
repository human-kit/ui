import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';

import OverflowRowTest from './overflow-row-test.svelte';

const FIXTURE = 'src/lib/overflow-row/overflow-row-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = null;
	target = null;
	vi.restoreAllMocks();
});

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));

/**
 * The server's page as the browser parses it. A script set through `innerHTML` does not run, so
 * each one is swapped for a copy that does, at the same place: `currentScript` finds its row.
 */
async function serverPage(props: Record<string, unknown>) {
	target = document.createElement('div');
	target.innerHTML = await commands.renderOnServer(FIXTURE, props);
	document.body.append(target);
	for (const old of target.querySelectorAll('script')) {
		const script = document.createElement('script');
		script.textContent = old.textContent;
		old.replaceWith(script);
	}
	// The observer reports after the next layout, before that frame paints.
	await frame();
	return target;
}

/** What a viewer sees: the boxes on screen in the row, in order, with their text and place. */
function painted(page: HTMLElement) {
	const row = page.querySelector<HTMLElement>('[role="list"]');
	if (!row) throw new Error('No row');
	const boxes: string[] = [];
	const visit = (element: Element) => {
		if (getComputedStyle(element).display === 'contents') {
			for (const child of element.children) visit(child);
			return;
		}
		const rect = element.getBoundingClientRect();
		if (rect.width === 0 && rect.height === 0) return;
		boxes.push(`${element.textContent?.trim()}@${rect.x},${rect.y},${rect.width},${rect.height}`);
	};
	for (const child of row.children) visit(child);
	const rect = row.getBoundingClientRect();
	return { row: `${rect.x},${rect.y},${rect.width},${rect.height}`, boxes };
}

describe('OverflowRow before hydration', () => {
	it.each([
		['some items fit', 90],
		['every item fits', 1000],
		['no item fits', 24]
	])('paints the measured layout from the server markup when %s', async (_, width) => {
		const page = await serverPage({ width });
		const before = painted(page);

		const warn = vi.spyOn(console, 'warn');
		const error = vi.spyOn(console, 'error');
		app = hydrate(OverflowRowTest, { target: page, props: { width } });
		flushSync();
		await frame();

		expect(painted(page)).toEqual(before);
		expect(page.querySelectorAll('[data-overflow-preview]').length).toBe(0);
		expect(warn).not.toHaveBeenCalled();
		expect(error).not.toHaveBeenCalled();
	});

	it('cuts the server row like the component does', async () => {
		const page = await serverPage({ width: 90 });
		const row = page.querySelector<HTMLElement>('[role="list"]');

		expect(row?.hasAttribute('data-measured')).toBe(true);
		const shown = [...(row?.querySelectorAll<HTMLElement>('[data-tag-id]') ?? [])].filter(
			(tag) => tag.getClientRects().length > 0
		);
		expect(shown.length).toBeGreaterThan(0);
		expect(shown.length).toBeLessThan(5);
		const chip = [...(row?.querySelectorAll<HTMLElement>('[data-testid="overflow"]') ?? [])].filter(
			(element) => element.getClientRects().length > 0
		);
		expect(chip.map((element) => element.textContent)).toEqual([`+${5 - shown.length}`]);
	});

	it('gives the items their own display back when the component measures another count', async () => {
		const page = await serverPage({ width: 90 });
		// The component sees a wider parent than the script did: it shows every item.
		app = hydrate(OverflowRowTest, { target: page, props: { width: 1000 } });
		flushSync();
		await frame();

		const row = page.querySelector<HTMLElement>('[role="list"]');
		const tags = [...(row?.querySelectorAll<HTMLElement>('[data-tag-id]') ?? [])];
		expect(tags.length).toBe(5);
		expect(tags.every((tag) => tag.style.display === '')).toBe(true);
		expect(row?.querySelector('[data-testid="overflow"]')).toBeNull();
	});
});

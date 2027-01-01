import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { cdp, server } from 'vitest/browser';
import DrawerListTest from './drawer-list-test.svelte';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Drives a real touch through the browser. A synthetic `PointerEvent` cannot start the native
 * scroll of the page, and that scroll is what ends a touch with `pointercancel`.
 */
async function touchDrag(target: HTMLElement, distance: number) {
	const frame = window.frameElement?.getBoundingClientRect();
	const scale = frame ? frame.width / window.innerWidth : 1;
	const rect = target.getBoundingClientRect();
	const x = rect.left + rect.width / 2;
	const y = rect.top + rect.height / 2;
	const point = (offset: number) => ({
		x: (frame?.left ?? 0) + x * scale,
		y: (frame?.top ?? 0) + (y + offset) * scale,
		id: 1
	});
	const session = cdp();
	const steps = 10;

	await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(0)] });
	for (let step = 1; step <= steps; step++) {
		await wait(20);
		await session.send('Input.dispatchTouchEvent', {
			type: 'touchMove',
			touchPoints: [point((distance * step) / steps)]
		});
	}
	await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
	await wait(100);
}

describe.skipIf(server.browser !== 'chromium').each([
	['a scrolling list', false],
	['a scrolling Drawer.Body', true]
])('Drawer with %s, on touch', (_name, inBody) => {
	it('follows a swipe in the closing direction when the list is at its top', async () => {
		const changes: boolean[] = [];
		await render(DrawerListTest, { inBody, onOpenChange: (open: boolean) => changes.push(open) });
		const rows = await openRows();

		await touchDrag(rows, 240);

		await expect.poll(() => changes).toEqual([false]);
		expect(rows.scrollTop).toBe(0);
	});

	it('scrolls the list when the swipe goes against the closing direction', async () => {
		const changes: boolean[] = [];
		await render(DrawerListTest, { inBody, onOpenChange: (open: boolean) => changes.push(open) });
		const rows = await openRows();

		await touchDrag(rows, -240);

		expect(rows.scrollTop).toBeGreaterThan(0);
		expect(changes).toEqual([]);
	});

	it('scrolls the list back to its top before the drawer follows', async () => {
		const changes: boolean[] = [];
		await render(DrawerListTest, { inBody, onOpenChange: (open: boolean) => changes.push(open) });
		const rows = await openRows();
		rows.scrollTop = 150;

		await touchDrag(rows, 120);

		expect(rows.scrollTop).toBeLessThan(150);
		expect(changes).toEqual([]);
	});
});

async function openRows() {
	await expect
		.poll(() => document.querySelector('[data-testid="rows"]')?.getBoundingClientRect().height)
		.toBeGreaterThan(0);
	// The panel slides in: wait until it stops.
	await wait(500);
	return document.querySelector<HTMLElement>('[data-testid="rows"]')!;
}

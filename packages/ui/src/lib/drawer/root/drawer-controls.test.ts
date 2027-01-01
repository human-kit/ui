import { describe, it, expect, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { cdp, server } from 'vitest/browser';
import DrawerControlsTest from './drawer-controls-test.svelte';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(() => {
	document.querySelectorAll('[data-drawer-content]').forEach((node) => node.remove());
	document.querySelectorAll('[data-drawer-overlay]').forEach((node) => node.remove());
	document.querySelectorAll('[data-drawer-viewport]').forEach((node) => node.remove());
});

/**
 * A real touch through the browser, so that the pointer capture, the `touch-action` and the
 * scroll of the page work as they do on a phone. `hold` is the time that the finger rests before it
 * moves, and `during` runs with the finger still down.
 */
async function touchDrag(
	target: HTMLElement,
	[dx, dy]: [number, number],
	options: { hold?: number; at?: [number, number]; during?: () => void } = {}
) {
	const frame = window.frameElement?.getBoundingClientRect();
	const scale = frame ? frame.width / window.innerWidth : 1;
	const rect = target.getBoundingClientRect();
	const [fx, fy] = options.at ?? [0.5, 0.5];
	const x = rect.left + rect.width * fx;
	const y = rect.top + rect.height * fy;
	const point = (px: number, py: number) => ({
		x: (frame?.left ?? 0) + (x + px) * scale,
		y: (frame?.top ?? 0) + (y + py) * scale,
		id: 1
	});
	const session = cdp();
	const steps = 12;

	await session.send('Input.dispatchTouchEvent', {
		type: 'touchStart',
		touchPoints: [point(0, 0)]
	});
	if (options.hold) await wait(options.hold);
	for (let step = 1; step <= steps; step++) {
		await wait(20);
		await session.send('Input.dispatchTouchEvent', {
			type: 'touchMove',
			touchPoints: [point((dx * step) / steps, (dy * step) / steps)]
		});
	}
	options.during?.();
	await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
	await wait(150);
}

function panel(): HTMLElement {
	return document.querySelector<HTMLElement>('[data-drawer-content]')!;
}

function byTestId<T extends HTMLElement = HTMLElement>(id: string): T {
	const element = document.querySelector<T>(`[data-testid="${id}"]`);
	if (!element) throw new Error(`No element with data-testid="${id}"`);
	return element;
}

/** The distance that the panel has followed a finger. */
function followed(): number {
	const content = panel();
	return Math.abs(
		parseFloat(content.style.getPropertyValue('--drawer-swipe-movement-x') || '0') +
			parseFloat(content.style.getPropertyValue('--drawer-swipe-movement-y') || '0')
	);
}

async function open() {
	await expect.poll(() => document.querySelector('[data-testid="drawer-content"]')).toBeTruthy();
	// The panel slides in: wait until it stops.
	await wait(500);
}

describe.skipIf(server.browser !== 'chromium')(
	'Drawer.Body with a control that has its own gesture',
	() => {
		describe.each([
			['bottom', [0, 60]],
			['right', [60, 0]]
		] as const)('in a %s drawer', (side, along) => {
			const [dx, dy] = along;
			const sign = side === 'bottom' ? 1 : 1;

			it('lets a slider keep a drag along its axis, and the panel stays', async () => {
				await render(DrawerControlsTest, { side, control: 'slider' });
				await open();
				const input = document.querySelector<HTMLInputElement>('[data-slider-input]')!;
				const before = input.value;
				let moved = 0;

				// The thumb, and from it a drag along the track: toward the closing direction of the panel.
				await touchDrag(byTestId('thumb'), [-dx * sign, -dy * sign], {
					during: () => (moved = followed())
				});

				expect(input.value).not.toBe(before);
				expect(moved).toBe(0);
				expect(panel().isConnected).toBe(true);
			});

			it('lets a slider keep a drag from its track, and the panel stays', async () => {
				await render(DrawerControlsTest, { side, control: 'slider' });
				await open();
				const input = document.querySelector<HTMLInputElement>('[data-slider-input]')!;
				let moved = 0;

				await touchDrag(byTestId('track'), [dx, dy], {
					at: side === 'bottom' ? [0.5, 0.3] : [0.3, 0.5],
					during: () => (moved = followed())
				});

				expect(input.value).not.toBe('50');
				expect(moved).toBe(0);
			});

			it('lets the color area keep a drag, and the panel stays', async () => {
				await render(DrawerControlsTest, { side, control: 'area' });
				await open();
				const before = [
					...document.querySelectorAll<HTMLInputElement>('[data-color-picker-area-input]')
				]
					.map((input) => input.value)
					.join();
				let moved = 0;

				await touchDrag(byTestId('area'), [dx, dy], { during: () => (moved = followed()) });

				const after = [
					...document.querySelectorAll<HTMLInputElement>('[data-color-picker-area-input]')
				]
					.map((input) => input.value)
					.join();
				expect(after).not.toBe(before);
				expect(moved).toBe(0);
			});

			it('lets a sortable item keep a drag that starts with a hold, and the panel stays', async () => {
				await render(DrawerControlsTest, { side, control: 'sortable' });
				await open();
				let moved = 0;
				let dragging = false;

				await touchDrag(byTestId('item-b'), [dx, dy], {
					hold: 300,
					during: () => {
						moved = followed();
						dragging = !!document.querySelector('[data-dragging], [data-source]');
					}
				});

				expect(dragging).toBe(true);
				expect(moved).toBe(0);
			});
		});

		it('lets a native horizontal scroller scroll, and the right panel stays', async () => {
			await render(DrawerControlsTest, { side: 'right', control: 'scroller' });
			await open();
			const scroller = byTestId('scroller');
			let moved = 0;

			await touchDrag(scroller, [-120, 0], { during: () => (moved = followed()) });

			expect(scroller.scrollLeft).toBeGreaterThan(0);
			expect(moved).toBe(0);
		});

		it('still drags the panel from plain content of the body', async () => {
			await render(DrawerControlsTest, { side: 'bottom', control: 'scroller' });
			await open();
			let moved = 0;

			// Down from an empty part of the body, which has no gesture of its own.
			await touchDrag(document.querySelector<HTMLElement>('[data-drawer-body]')!, [0, 60], {
				at: [0.5, 0.85],
				during: () => (moved = followed())
			});

			expect(moved).toBeGreaterThan(0);
		});
	}
);

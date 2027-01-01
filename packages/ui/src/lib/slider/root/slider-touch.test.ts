import { describe, it, expect, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { cdp, server } from 'vitest/browser';
import SliderTest from './slider-test.svelte';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

let spacer: HTMLElement | null = null;
afterEach(() => {
	spacer?.remove();
	spacer = null;
	window.scrollTo(0, 0);
});

/**
 * Waits until the page stays at its top for some frames. `scrollTo` alone is not enough. A scroll
 * step of the swipe of the test before can still be on its way. It then moves the page after the
 * reset.
 */
async function pageAtRest() {
	for (let calm = 0; calm < 10; calm++) {
		if (window.scrollY !== 0) {
			window.scrollTo(0, 0);
			calm = 0;
		}
		await new Promise((resolve) => requestAnimationFrame(resolve));
	}
}

/** A real touch through the browser: a synthetic event cannot start the native scroll. */
async function touchDrag(target: HTMLElement, [dx, dy]: [number, number]) {
	const frame = window.frameElement?.getBoundingClientRect();
	const scale = frame ? frame.width / window.innerWidth : 1;
	const rect = target.getBoundingClientRect();
	const x = rect.left + rect.width / 2;
	const y = rect.top + rect.height / 2;
	const point = (fraction: number) => ({
		x: (frame?.left ?? 0) + (x + dx * fraction) * scale,
		y: (frame?.top ?? 0) + (y + dy * fraction) * scale,
		id: 1
	});
	const session = cdp();
	await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(0)] });
	for (let step = 1; step <= 10; step++) {
		await wait(20);
		await session.send('Input.dispatchTouchEvent', {
			type: 'touchMove',
			touchPoints: [point(step / 10)]
		});
	}
	await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
	await wait(150);
}

describe.skipIf(server.browser !== 'chromium')('Slider, on a real touch', () => {
	async function mount(props: Record<string, unknown>) {
		await render(SliderTest, props);
		spacer = document.createElement('div');
		spacer.style.height = '3000px';
		document.body.append(spacer);
		await pageAtRest();
	}
	const input = () => document.querySelector<HTMLInputElement>('[data-slider-input="true"]')!;
	const track = () => document.querySelector<HTMLElement>('[data-slider-track="true"]')!;

	it('scrolls the page for a vertical swipe that starts on the track, and keeps the value', async () => {
		await mount({ defaultValue: 30 });
		await touchDrag(track(), [0, -150]);

		expect(window.scrollY).toBeGreaterThan(20);
		expect(input().value).toBe('30');
	});

	it('moves the thumb for a horizontal swipe on the track, and does not scroll', async () => {
		await mount({ defaultValue: 30 });
		await touchDrag(track(), [80, 0]);

		expect(Number(input().value)).toBeGreaterThan(30);
		expect(window.scrollY).toBe(0);
	});
});

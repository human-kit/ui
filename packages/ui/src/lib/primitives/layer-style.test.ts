import { flushSync } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { pushLayer, removeLayer } from './layer-stack.js';
import LayerStyleTest from './layer-style-test.svelte';

const COVERS = [
	'Popover.Overlay',
	'Menu.Overlay',
	'Dialog.Overlay',
	'Drawer.Overlay',
	'Drawer.Viewport'
];

const layer = () => document.querySelector<HTMLElement>('[data-testid="layer"]')!;
const frame = () => new Promise(requestAnimationFrame);

async function show(props: {
	part: string;
	style?: string;
	open?: boolean;
	followPointer?: 'both';
}) {
	const { rerender } = await render(LayerStyleTest, props);
	await expect.poll(layer).not.toBeNull();
	return rerender;
}

describe.each(COVERS)('The style of a layer that covers the page: %s', (part) => {
	it('covers the page, and the style of the application wins', async () => {
		const place = () => {
			const { position, inset } = getComputedStyle(layer());
			return [position, inset];
		};
		const rerender = await show({ part });
		expect(place()).toEqual(['fixed', '0px']);
		const { zIndex } = getComputedStyle(layer());
		expect(Number(zIndex)).toBeGreaterThan(0);

		await rerender({ style: 'color: rgb(1, 2, 3)' });
		expect(place()).toEqual(['fixed', '0px']);
		expect(getComputedStyle(layer()).color).toBe('rgb(1, 2, 3)');
		expect(getComputedStyle(layer()).zIndex).toBe(zIndex);

		// A layer in a box, for example in the preview of a phone.
		await rerender({ style: 'position: absolute; inset: 40px; z-index: 1234' });
		expect(place()).toEqual(['absolute', '40px']);
		expect(getComputedStyle(layer()).zIndex).toBe('1234');

		await rerender({ style: undefined });
		expect(place()).toEqual(['fixed', '0px']);
		expect(getComputedStyle(layer()).zIndex).toBe(zIndex);
	});
});

describe.each(['Drawer.Content', 'Drawer.SwipeArea'])('The style of %s', (part) => {
	it('is fixed, and the style of the application wins', async () => {
		const rerender = await show({ part, style: 'color: rgb(1, 2, 3)' });
		expect(getComputedStyle(layer()).position).toBe('fixed');
		await rerender({ style: 'position: absolute' });
		expect(getComputedStyle(layer()).position).toBe('absolute');
	});
});

// `Tooltip.Content` writes its style by hand, and the action writes the position after it.
describe('The position of a tooltip after a change of its style', () => {
	it('is right before the paint when it opens in the middle of the exit, with a new level', async () => {
		const rerender = await show({ part: 'Tooltip', open: true });
		await frame();
		const { left, top, zIndex } = layer().style;
		expect(parseFloat(left)).toBeGreaterThan(0);
		const panel = layer();

		await rerender({ open: false });
		await expect.poll(() => layer()?.hasAttribute('data-exiting')).toBe(true);
		const dialog = pushLayer('dialog');
		try {
			await rerender({ open: true });
			// No wait: a microtask is before the frame, and before the observers of `autoUpdate`.
			await Promise.resolve();
			expect(layer()).toBe(panel);
			expect(Number(panel.style.zIndex)).toBe(Number(zIndex) + 10);
			expect([panel.style.left, panel.style.top]).toEqual([left, top]);
			expect(panel.style.position).toBe('fixed');
		} finally {
			removeLayer(dialog);
		}
	});

	it('is right before the paint at each move, when the application changes the style too', async () => {
		await show({ part: 'Tooltip', open: true, followPointer: 'both' });
		await frame();
		const trigger = document.querySelector<HTMLElement>('[data-testid="trigger"]')!;
		const box = trigger.getBoundingClientRect();
		for (let move = 1; move <= 12; move++) {
			const clientX = box.left + 10 + move * 12;
			const clientY = box.top + 5 + move * 2;
			trigger.dispatchEvent(new PointerEvent('pointermove', { clientX, clientY, bubbles: true }));
			flushSync();
			await Promise.resolve();
			const { style } = layer();
			expect(style.getPropertyValue('--moves')).toBe(String(move));
			const { left, width, bottom } = layer().getBoundingClientRect();
			expect(Math.abs(left + width / 2 - clientX)).toBeLessThanOrEqual(1);
			expect(Math.abs(clientY - bottom - 8)).toBeLessThanOrEqual(1);
		}
	});
});

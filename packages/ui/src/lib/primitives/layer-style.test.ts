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
	const { rerender } = render(LayerStyleTest, props);
	await expect.poll(layer).not.toBeNull();
	return rerender;
}

describe.each(COVERS)('The style of a layer that covers the page: %s', (part) => {
	it('covers the page with each style, and takes the rest of it', async () => {
		const covers = () => {
			const { position, inset } = getComputedStyle(layer());
			expect([position, inset]).toEqual(['fixed', '0px']);
		};
		const rerender = await show({ part });
		covers();
		const { zIndex } = getComputedStyle(layer());
		expect(Number(zIndex)).toBeGreaterThan(0);

		await rerender({ style: 'position: absolute; inset: 40px; color: rgb(1, 2, 3)' });
		covers();
		expect(getComputedStyle(layer()).color).toBe('rgb(1, 2, 3)');
		expect(getComputedStyle(layer()).zIndex).toBe(zIndex);

		await rerender({ style: 'z-index: 1234' });
		covers();
		expect(getComputedStyle(layer()).zIndex).toBe('1234');
	});
});

describe.each(['Drawer.Content', 'Drawer.SwipeArea'])('The style of %s', (part) => {
	it('keeps its position, and can have a space at the edges', async () => {
		await show({ part, style: 'position: static; left: 16px; right: 16px' });
		const { position, left, right } = getComputedStyle(layer());
		expect(position).toBe('fixed');
		if (part === 'Drawer.Content') expect([left, right]).toEqual(['16px', '16px']);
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

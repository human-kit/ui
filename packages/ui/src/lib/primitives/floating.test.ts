import { afterEach, describe, expect, it, vi } from 'vitest';
import { floating } from './floating.js';

// A tooltip 105.08px wide centred over a 26px button lands between pixels.
async function place(ratio: number) {
	vi.stubGlobal('devicePixelRatio', ratio);
	const anchor = document.createElement('button');
	anchor.style.cssText =
		'position:fixed;left:99.8px;top:371.4px;width:26px;height:26px;padding:0;border:0;';
	const panel = document.createElement('div');
	panel.style.cssText = 'position:fixed;width:105.08px;height:30.2px;';
	const arrow = document.createElement('div');
	arrow.style.cssText = 'position:absolute;width:12px;height:6px;';
	panel.append(arrow);
	document.body.append(anchor, panel);
	let raw = { x: 0, y: 0 };
	const action = floating(panel, {
		anchor,
		arrow,
		placement: 'top',
		onPositionUpdate: (x, y) => (raw = { x, y })
	});
	await vi.waitFor(() => expect(panel.style.left).not.toBe(''));
	action?.destroy?.();
	return { panel, arrow, raw };
}

describe('floating position', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
		document.body.innerHTML = '';
	});

	it('snaps the panel and its arrow to whole pixels on a 1x screen', async () => {
		const { panel, arrow, raw } = await place(1);
		// The computed position is between pixels on the two axes.
		expect(raw.x).toBeCloseTo(60.26, 1);
		expect(raw.y).toBeCloseTo(333.2, 1);
		expect(panel.style.left).toBe('60px');
		expect(panel.style.top).toBe('333px');
		expect(arrow.style.left).toBe('47px');
	});

	it('snaps to half pixels on a 2x screen, its device pixels', async () => {
		const { panel, arrow } = await place(2);
		expect(panel.style.left).toBe('60.5px');
		expect(panel.style.top).toBe('333px');
		expect(arrow.style.left).toBe('46.5px');
	});

	it.each([
		['leaves the page', (anchor: HTMLElement) => anchor.remove()],
		['is hidden', (anchor: HTMLElement) => (anchor.style.display = 'none')]
	])('keeps its place when the anchor %s', async (_, hide) => {
		const anchor = document.createElement('button');
		anchor.style.cssText = 'position: absolute; left: 150px; top: 200px; width: 60px; height: 20px';
		const panel = document.createElement('div');
		panel.style.cssText = 'position: fixed; width: 80px; height: 30px';
		document.body.append(anchor, panel);
		const action = floating(panel, { anchor, placement: 'bottom-start' });
		const place = () => {
			const { left, top } = panel.getBoundingClientRect();
			return [left, top];
		};
		await expect.poll(place).toEqual([150, 228]);

		hide(anchor);
		// The observers tell of the change in the frames after it, and a resize asks for a place too.
		for (let frame = 0; frame < 3; frame++) await new Promise(requestAnimationFrame);
		window.dispatchEvent(new Event('resize'));
		await new Promise(requestAnimationFrame);
		expect(place()).toEqual([150, 228]);

		// It follows an anchor that comes back.
		anchor.style.cssText = 'position: absolute; left: 50px; top: 100px; width: 60px; height: 20px';
		document.body.append(anchor);
		await expect.poll(place).toEqual([50, 128]);

		action.destroy();
		anchor.remove();
		panel.remove();
	});
});

// A panel that grows from `--transform-origin` must start at its anchor. The point is thus on the
// edges that the two share, or in the middle of a placement with no alignment.
describe('the transform origin', () => {
	afterEach(() => (document.body.innerHTML = ''));

	const SIDES = ['top', 'bottom', 'left', 'right'] as const;
	const PLACEMENTS = SIDES.flatMap((side) => [side, `${side}-start`, `${side}-end`] as const);

	describe.each(['ltr', 'rtl'])('in a %s page', (dir) => {
		it.each(PLACEMENTS)('is at the anchor for %s', async (placement) => {
			const anchor = document.createElement('button');
			anchor.style.cssText =
				'position:fixed;left:180px;top:400px;width:40px;height:40px;padding:0;border:0;';
			const panel = document.createElement('div');
			panel.dir = dir;
			panel.style.cssText = 'position:fixed;width:120px;height:90px;';
			document.body.append(anchor, panel);
			const action = floating(panel, { anchor, placement, offset: 0 });
			await vi.waitFor(() => expect(panel.style.left).not.toBe(''));
			action?.destroy?.();

			const box = panel.getBoundingClientRect();
			const target = anchor.getBoundingClientRect();
			const [x, y] = panel.style.getPropertyValue('--transform-origin').split(' ');
			const center = ({ left, top, width, height }: DOMRect) => [
				left + width / 2,
				top + height / 2
			];
			const side = placement.split('-')[0];
			const opposite = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' } as const;
			for (const [axis, name] of [x, y].entries()) {
				if (name === 'center') expect(center(box)[axis]).toBeCloseTo(center(target)[axis], 0);
				else {
					const edge = name as (typeof SIDES)[number];
					// On the main axis the panel touches the opposite edge of the anchor.
					const isMain = opposite[edge] === side;
					expect(box[edge]).toBeCloseTo(target[isMain ? opposite[edge] : edge], 0);
				}
			}
		});
	});
});

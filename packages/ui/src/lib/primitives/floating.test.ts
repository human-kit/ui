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
});

import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@floating-ui/dom', async (importOriginal) => {
	const actual = await importOriginal<typeof import('@floating-ui/dom')>();
	return {
		...actual,
		// A tooltip 105.08px wide centred over a 26px button lands between pixels.
		computePosition: vi.fn(async () => ({
			x: 562.461,
			y: 333.188,
			placement: 'top',
			strategy: 'fixed',
			middlewareData: { arrow: { x: 39.54 } }
		})),
		autoUpdate: vi.fn((_anchor, _floating, update: () => void) => {
			update();
			return () => {};
		})
	};
});

const { floating } = await import('./floating.js');

async function place(ratio: number) {
	vi.stubGlobal('devicePixelRatio', ratio);
	const anchor = document.createElement('button');
	const panel = document.createElement('div');
	const arrow = document.createElement('div');
	document.body.append(anchor, panel);
	const action = floating(panel, { anchor, arrow });
	await vi.waitFor(() => expect(panel.style.left).not.toBe(''));
	action?.destroy?.();
	return { panel, arrow };
}

describe('floating position', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
		document.body.innerHTML = '';
	});

	it('snaps the panel and its arrow to whole pixels on a 1x screen', async () => {
		const { panel, arrow } = await place(1);
		expect(panel.style.left).toBe('562px');
		expect(panel.style.top).toBe('333px');
		expect(arrow.style.left).toBe('40px');
	});

	it('snaps to half pixels on a 2x screen, its device pixels', async () => {
		const { panel, arrow } = await place(2);
		expect(panel.style.left).toBe('562.5px');
		expect(panel.style.top).toBe('333px');
		expect(arrow.style.left).toBe('39.5px');
	});
});

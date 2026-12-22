// The maths of the positioning code, without a DOM: the measurements are given, and each
// expected number is computed by hand. The parity tests in `parity/` cover the measurements.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Rect } from './types.js';

type World = {
	anchor: Rect;
	panel: { width: number; height: number };
	/** The size that the panel has after `size` writes on it. */
	resized?: { width: number; height: number };
	viewport: Rect;
	boundary?: Rect;
	arrow: number;
	rtl: boolean;
};

const world: World = {
	anchor: { x: 0, y: 0, width: 0, height: 0 },
	panel: { width: 0, height: 0 },
	viewport: { x: 0, y: 0, width: 1000, height: 800 },
	arrow: 10,
	rtl: false
};
let applied = false;

const ARROW = { isArrow: true } as unknown as HTMLElement;
const PANEL = { clientWidth: 0, clientHeight: 0 } as unknown as HTMLElement;
const BOUNDARY = {} as Element;

vi.mock('./measure.js', () => ({
	measure: () => ({
		reference: { ...world.anchor },
		floating: { x: 0, y: 0, ...(applied && world.resized ? world.resized : world.panel) }
	}),
	frameOf: () => ({ sx: 1, sy: 1, sl: 0, st: 0, ox: 0, oy: 0, vx: 0, vy: 0 }),
	toViewport: (_frame: unknown, rect: Rect) => rect,
	clippingRect: (_state: unknown, boundary?: Element | null) =>
		boundary ? world.boundary : world.viewport,
	sizeOf: (element: unknown) =>
		element === ARROW
			? { width: world.arrow, height: world.arrow, rounded: false }
			: { ...(applied && world.resized ? world.resized : world.panel), rounded: false },
	offsetParentOf: () => null
}));

const { arrow, computePosition, flip, limitShift, offset, shift, size, detectOverflow } =
	await import('./index.js');

const horizontal = (placement: string) =>
	placement.startsWith('left') || placement.startsWith('right');

function position(
	placement: Parameters<typeof computePosition>[2],
	options: {
		offset?: number;
		flip?: boolean;
		padding?: number;
		boundary?: boolean;
		arrow?: boolean;
	} = {}
) {
	const padding = options.padding ?? 0;
	const boundary = options.boundary ? BOUNDARY : null;
	(PANEL as { clientWidth: number }).clientWidth = world.panel.width;
	(PANEL as { clientHeight: number }).clientHeight = world.panel.height;
	return computePosition({} as Element, PANEL, placement, [
		offset(options.offset ?? 0),
		...(options.flip === false ? [] : [flip({ boundary, padding })]),
		shift({ boundary, padding, crossAxis: horizontal, limiter: limitShift }),
		size({ padding, apply: () => (applied = true) }),
		...(options.arrow ? [arrow(ARROW)] : [])
	]);
}

describe('floating position maths', () => {
	beforeEach(() => {
		vi.stubGlobal('getComputedStyle', () => ({ direction: world.rtl ? 'rtl' : 'ltr' }));
		applied = false;
		world.anchor = { x: 400, y: 300, width: 100, height: 40 };
		world.panel = { width: 200, height: 120 };
		world.resized = undefined;
		world.viewport = { x: 0, y: 0, width: 1000, height: 800 };
		world.boundary = undefined;
		world.arrow = 10;
		world.rtl = false;
	});

	it('puts the panel on each side of the anchor, in the centre of the edge', () => {
		expect(position('bottom')).toMatchObject({ x: 350, y: 340, placement: 'bottom' });
		expect(position('top')).toMatchObject({ x: 350, y: 180, placement: 'top' });
		expect(position('right')).toMatchObject({ x: 500, y: 260, placement: 'right' });
		expect(position('left')).toMatchObject({ x: 200, y: 260, placement: 'left' });
	});

	it('aligns the panel with the start or the end of the edge', () => {
		expect(position('bottom-start')).toMatchObject({ x: 400, y: 340 });
		expect(position('bottom-end')).toMatchObject({ x: 300, y: 340 });
		expect(position('right-start')).toMatchObject({ x: 500, y: 300 });
		expect(position('right-end')).toMatchObject({ x: 500, y: 220 });
	});

	it('changes the sides of start and end in a right-to-left panel, on a horizontal edge only', () => {
		world.rtl = true;
		expect(position('bottom-start')).toMatchObject({ x: 300, y: 340 });
		expect(position('top-end')).toMatchObject({ x: 400, y: 180 });
		expect(position('right-start')).toMatchObject({ x: 500, y: 300 });
	});

	it('moves the panel away from the anchor by the offset', () => {
		expect(position('bottom', { offset: 8 })).toMatchObject({ x: 350, y: 348 });
		expect(position('top', { offset: 8 })).toMatchObject({ x: 350, y: 172 });
		expect(position('left', { offset: 8 })).toMatchObject({ x: 192, y: 260 });
		expect(position('right', { offset: 8 })).toMatchObject({ x: 508, y: 260 });
	});

	it('goes to the opposite side when the first side has no room', () => {
		world.anchor.y = 700;
		// Below the anchor the panel would end at 860, past the viewport of 800.
		expect(position('bottom', { offset: 8 })).toMatchObject({ y: 572, placement: 'top' });
		// Without the flip the panel stays below, and the main axis of `bottom` does not shift.
		expect(position('bottom', { offset: 8, flip: false })).toMatchObject({
			y: 748,
			placement: 'bottom'
		});
	});

	it('tries the other alignment before the opposite side', () => {
		// Aligned with the start, the panel would end at 1050.
		world.anchor.x = 850;
		expect(position('bottom-start')).toMatchObject({ x: 750, placement: 'bottom-end' });
		// On the bottom edge no alignment fits, and the opposite side does.
		world.anchor = { x: 850, y: 700, width: 100, height: 40 };
		expect(position('bottom-start')).toMatchObject({ x: 750, y: 580, placement: 'top-end' });
	});

	it('keeps the placement with the smallest overflow when no side has room', () => {
		world.viewport = { x: 0, y: 0, width: 1000, height: 200 };
		world.anchor = { x: 400, y: 90, width: 100, height: 40 };
		// Below: 250 - 200 = 50 past the end. Above: 30 past the start.
		expect(position('bottom').placement).toBe('top');
		world.anchor.y = 60;
		// Below: 20 past the end. Above: 60 past the start.
		expect(position('bottom').placement).toBe('bottom');
	});

	it('keeps the gap of the padding, and flips before the panel enters it', () => {
		world.anchor.y = 636;
		// The panel ends at 796: inside the viewport, but inside the padding of 8.
		expect(position('bottom').placement).toBe('bottom');
		expect(position('bottom', { padding: 8 }).placement).toBe('top');
	});

	it('shifts the panel along the edge to keep it in the limits', () => {
		world.anchor.x = 20;
		// The centre of the edge gives -30.
		expect(position('bottom', { flip: false })).toMatchObject({ x: 0, y: 340 });
		expect(position('bottom', { flip: false, padding: 8 })).toMatchObject({ x: 8, y: 340 });
		world.anchor.x = 950;
		expect(position('bottom', { flip: false, padding: 8 })).toMatchObject({ x: 792 });
	});

	it('stops the shift when the panel would leave its anchor', () => {
		// The anchor is past the left edge of the viewport.
		world.anchor.x = -400;
		// The panel does not go farther than the right end of the anchor: -400 + 100.
		expect(position('bottom', { flip: false })).toMatchObject({ x: -300 });
		world.anchor.x = 1300;
		// And not before the left end of the anchor, less its own width.
		expect(position('bottom', { flip: false })).toMatchObject({ x: 1100 });
	});

	it('shifts on the two axes for a side placement, and keeps the offset as a gap', () => {
		world.viewport = { x: 0, y: 0, width: 560, height: 800 };
		world.anchor = { x: 300, y: 10, width: 100, height: 40 };
		// To the right the panel would end at 608, and to the left it would start at 92.
		const side = position('right-start', { offset: 8, flip: false });
		// The shift on the side axis pulls it back to 560 - 200. The limit, 300 + 100 + 8, is farther.
		expect(side.x).toBe(360);
		expect(side.shift).toEqual({ x: true, y: true });
		const below = position('bottom', { flip: false });
		expect(below.shift).toEqual({ x: true, y: false });
	});

	it('uses the boundary for the flip and the shift, and the viewport for the size', () => {
		world.boundary = { x: 300, y: 200, width: 400, height: 300 };
		// The boundary ends at 500 and the panel would end at 460 + 120.
		world.anchor.y = 420;
		const result = position('bottom', { boundary: true });
		expect(result.placement).toBe('top');
		expect(result.y).toBe(300);
		// The space is the space in the viewport: from the top of the viewport to the anchor.
		expect(result.availableHeight).toBe(420);
		expect(result.availableWidth).toBe(1000);
	});

	it('gives the space between the anchor and the limit as the available size', () => {
		const below = position('bottom', { offset: 8, padding: 8 });
		// From 348 to 800 - 8.
		expect(below.availableHeight).toBe(444);
		// The shift is active on x: the full width between the paddings.
		expect(below.availableWidth).toBe(984);
		const right = position('right-start', { offset: 8, padding: 8 });
		// The shift is active on the two axes for a side placement.
		expect(right.availableWidth).toBe(984);
		expect(right.availableHeight).toBe(784);
	});

	it('computes the position again when the panel changes its size', () => {
		world.panel = { width: 200, height: 700 };
		world.resized = { width: 200, height: 452 };
		world.anchor.y = 300;
		const result = position('bottom', { flip: false });
		expect(result.rects.floating.height).toBe(452);
		expect(result).toMatchObject({ x: 350, y: 340 });
	});

	it('points the arrow at the centre of the anchor', () => {
		const centred = position('bottom', { arrow: true });
		// The panel is 200 wide and the arrow 10: the centre is at 95.
		expect(centred.arrow).toMatchObject({ x: 95, centerOffset: 0 });
		expect(centred.arrow?.y).toBeUndefined();
		// The panel is shifted by 30, and the arrow moves the other way to stay on the anchor.
		world.anchor.x = 20;
		expect(position('bottom', { arrow: true, flip: false }).arrow).toMatchObject({ x: 65 });
		expect(position('right', { arrow: true }).arrow).toMatchObject({ y: 55 });
	});

	it('keeps the arrow in the panel when the anchor is far from its centre', () => {
		world.anchor = { x: 900, y: 300, width: 100, height: 40 };
		world.viewport = { x: 0, y: 0, width: 960, height: 800 };
		// The panel is shifted to end at 960, thus it starts at 760. The centre of the anchor is at 950.
		const result = position('bottom', { arrow: true, flip: false });
		expect(result.x).toBe(760);
		expect(result.arrow?.x).toBe(185);
	});

	it('moves an aligned panel so that the arrow can reach a small anchor', () => {
		world.anchor = { x: 400, y: 300, width: 4, height: 4 };
		world.arrow = 20;
		const result = position('bottom-start', { arrow: true });
		// The centre of the anchor is at 402, and the arrow, 20 wide, can not start before 0.
		expect(result.arrow).toMatchObject({ x: 0, alignmentOffset: -8 });
		expect(result.x).toBe(392);
	});

	it('gives the overflow on each side, with the padding added', () => {
		const state = position('bottom', { flip: false });
		expect(detectOverflow(state)).toEqual({ top: -340, bottom: -340, left: -350, right: -450 });
		expect(detectOverflow(state, { padding: 10 })).toEqual({
			top: -330,
			bottom: -330,
			left: -340,
			right: -440
		});
	});
});

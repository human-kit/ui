import { detectOverflow, type OverflowOptions } from './overflow.js';
import { crossOf, isOriginSide, lengthOf, sideAxisOf, sideOf } from './placement.js';
import type { Axis, Placement, State, Step } from './types.js';

export type ShiftOptions = OverflowOptions & {
	/** Shift also on the axis that goes away from the anchor. */
	crossAxis?: boolean | ((placement: Placement) => boolean);
	/** Limits the coordinates that the shift gives. See `limitShift`. */
	limiter?: (state: State, x: number, y: number) => { x: number; y: number };
};

const clamp = (start: number, value: number, end: number) => Math.max(start, Math.min(value, end));

/** Moves the panel along its axes to keep it inside its limits. */
export function shift({ crossAxis = false, limiter, ...options }: ShiftOptions = {}): Step {
	return (state) => {
		const overflow = detectOverflow(state, options);
		const cross = sideAxisOf(state.placement);
		const main = crossOf(cross);
		const checkCross = typeof crossAxis === 'function' ? crossAxis(state.placement) : crossAxis;
		const coords = { x: state.x, y: state.y };

		const keepInside = (axis: Axis) => {
			const start = coords[axis] + overflow[axis === 'y' ? 'top' : 'left'];
			const end = coords[axis] - overflow[axis === 'y' ? 'bottom' : 'right'];
			coords[axis] = clamp(start, coords[axis], end);
		};
		keepInside(main);
		if (checkCross) keepInside(cross);

		const limited = limiter ? limiter(state, coords.x, coords.y) : coords;
		state.x = limited.x;
		state.y = limited.y;
		state.shift = { [main]: true, [cross]: checkCross } as { x: boolean; y: boolean };
	};
}

/** Stops the shift when the panel would no longer touch its anchor. */
export function limitShift(state: State, x: number, y: number): { x: number; y: number } {
	const { reference, floating } = state.rects;
	const coords = { x, y };
	const cross = sideAxisOf(state.placement);
	const main = crossOf(cross);
	const mainLength = lengthOf(main);
	const crossLength = lengthOf(cross);
	const limit = (axis: Axis, min: number, max: number) => {
		if (coords[axis] < min) coords[axis] = min;
		else if (coords[axis] > max) coords[axis] = max;
	};

	limit(main, reference[main] - floating[mainLength], reference[main] + reference[mainLength]);

	// On the side axis the gap that `offset` made stays between the panel and its anchor.
	const gap = state.offset?.[cross] || 0;
	const origin = isOriginSide(sideOf(state.placement));
	limit(
		cross,
		reference[cross] - floating[crossLength] + (origin ? gap : 0),
		reference[cross] + reference[crossLength] + (origin ? 0 : gap)
	);
	return coords;
}

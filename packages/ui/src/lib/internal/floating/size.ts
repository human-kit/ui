import { detectOverflow, type OverflowOptions } from './overflow.js';
import { sizeOf } from './measure.js';
import { alignmentOf, sideOf } from './placement.js';
import { RESET_RECTS, type State, type Step } from './types.js';

export type SizeOptions = OverflowOptions & {
	/**
	 * Receives the state with `availableWidth` and `availableHeight`, to write them on the
	 * panel. When the panel changes its size as a result, the computation starts again.
	 */
	apply?: (state: State & { availableWidth: number; availableHeight: number }) => void;
};

/**
 * Gives the space that the panel can use before it goes past its limits. It must come after
 * `shift`: on an axis where the shift is active, the full space between the limits is free.
 */
export function size({ apply, ...options }: SizeOptions = {}): Step {
	return (state) => {
		const overflow = detectOverflow(state, options);
		const side = sideOf(state.placement);
		const alignment = alignmentOf(state.placement);
		const { width, height } = state.rects.floating;

		let heightSide: 'top' | 'bottom';
		let widthSide: 'left' | 'right';
		if (side === 'top' || side === 'bottom') {
			heightSide = side;
			widthSide = alignment === (state.rtl ? 'start' : 'end') ? 'left' : 'right';
		} else {
			widthSide = side;
			heightSide = alignment === 'end' ? 'top' : 'bottom';
		}

		const fullHeight = height - overflow.top - overflow.bottom;
		const fullWidth = width - overflow.left - overflow.right;
		state.availableHeight = state.shift?.y
			? fullHeight
			: Math.min(height - overflow[heightSide], fullHeight);
		state.availableWidth = state.shift?.x
			? fullWidth
			: Math.min(width - overflow[widthSide], fullWidth);

		if (!apply) return;
		apply(state as State & { availableWidth: number; availableHeight: number });
		// The styles that `apply` wrote can change the layout: the measurements are no longer good.
		state.frame = undefined;
		state.clips.clear();
		const next = sizeOf(state.floating);
		if (width !== next.width || height !== next.height) return RESET_RECTS;
	};
}

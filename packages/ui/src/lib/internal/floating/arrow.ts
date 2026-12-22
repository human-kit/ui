import { offsetParentOf, sizeOf } from './measure.js';
import { alignmentOf, crossOf, lengthOf, sideAxisOf } from './placement.js';
import { RESET, type Step } from './types.js';

/**
 * Gives the position of an arrow inside the panel, on the edge that faces the anchor, so
 * that the arrow points at the centre of the anchor. The result is in `state.arrow`.
 */
export function arrow(element: HTMLElement): Step {
	return (state) => {
		const { reference, floating } = state.rects;
		const axis = crossOf(sideAxisOf(state.placement));
		const length = lengthOf(axis);
		const clientLength = axis === 'y' ? 'clientHeight' : 'clientWidth';
		const arrowLength = sizeOf(element)[length];

		const endGap = reference[length] + reference[axis] - state[axis] - floating[length];
		const startGap = state[axis] - reference[axis];
		// The length of the edge that the arrow moves along.
		const edge =
			offsetParentOf(element)?.[clientLength] || state.floating[clientLength] || floating[length];

		// The arrow can not go nearer to a corner than this.
		const padding = Math.min(0, edge / 2 - arrowLength / 2 - 1);
		const min = padding;
		const max = edge - arrowLength - padding;
		const center = edge / 2 - arrowLength / 2 + (endGap / 2 - startGap / 2);
		const position = Math.max(min, Math.min(center, max));

		// An aligned panel that is past the end of a small anchor: move the panel, so that the
		// arrow can point at the anchor.
		const move =
			!state.arrow &&
			alignmentOf(state.placement) != null &&
			center !== position &&
			reference[length] / 2 - padding - arrowLength / 2 < 0;
		const alignmentOffset = move ? (center < min ? center - min : center - max) : 0;

		state[axis] += alignmentOffset;
		state.arrow = {
			...state.arrow,
			[axis]: position,
			centerOffset: center - position - alignmentOffset,
			...(move && { alignmentOffset })
		};
		if (move) return RESET;
	};
}

import { isOriginSide, sideAxisOf, sideOf } from './placement.js';
import type { Step } from './types.js';

/** Moves the panel away from the anchor by a distance, in pixels. */
export function offset(distance: number): Step {
	return (state) => {
		const { placement } = state;
		// The arrow step moved the panel and started the steps again: the offset is in already.
		if (placement === state.offset?.placement && state.arrow?.alignmentOffset) return;
		const axis = sideAxisOf(placement);
		const delta = { x: 0, y: 0 };
		delta[axis] = distance * (isOriginSide(sideOf(placement)) ? -1 : 1);
		state[axis] += delta[axis];
		state.offset = { ...delta, placement };
	};
}

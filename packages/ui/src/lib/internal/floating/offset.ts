import { crossOf, isOriginSide, sideAxisOf, sideOf } from './placement.js';
import type { State, Step } from './types.js';

/** A distance away from the anchor, and a distance along its edge, in pixels. */
export type Offset = number | ((state: State) => [distance: number, along: number]);

/** Moves the panel away from the anchor, and along its edge when the offset gives it. */
export function offset(value: Offset): Step {
	return (state) => {
		const { placement } = state;
		// The arrow step moved the panel and started the steps again: the offset is in already.
		if (placement === state.offset?.placement && state.arrow?.alignmentOffset) return;
		const axis = sideAxisOf(placement);
		const [distance, along] = typeof value === 'number' ? [value, 0] : value(state);
		const delta = { x: 0, y: 0 };
		delta[axis] = distance * (isOriginSide(sideOf(placement)) ? -1 : 1);
		delta[crossOf(axis)] = along;
		state.x += delta.x;
		state.y += delta.y;
		state.offset = { ...delta, placement };
	};
}

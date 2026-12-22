import { measure } from './measure.js';
import { place } from './placement.js';
import {
	RESET,
	RESET_RECTS,
	type Placement,
	type ReferenceElement,
	type State,
	type Step
} from './types.js';

// A limit, so that two steps that undo each other can not run without end.
const MAX_RESETS = 50;

/**
 * Computes the `left` and `top` that put a fixed panel against an anchor. The steps run in
 * order, and each one can change the coordinates or start the steps again.
 */
export function computePosition(
	reference: ReferenceElement,
	floating: HTMLElement,
	placement: Placement,
	steps: Step[]
): State {
	const state = {
		reference,
		floating,
		placement,
		initialPlacement: placement,
		rtl: getComputedStyle(floating).direction === 'rtl',
		x: 0,
		y: 0,
		clips: new Map()
	} as State;
	state.rects = measure(state);
	place(state);

	let resets = 0;
	for (let index = 0; index < steps.length; index++) {
		const reset = steps[index](state);
		if (reset && resets < MAX_RESETS) {
			resets++;
			if (reset !== RESET) {
				if (reset === RESET_RECTS) state.rects = measure(state);
				else state.placement = reset;
				place(state);
			}
			index = -1;
		}
	}
	return state;
}

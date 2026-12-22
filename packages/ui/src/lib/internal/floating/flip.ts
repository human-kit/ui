import { detectOverflow, type OverflowOptions } from './overflow.js';
import {
	alignmentOf,
	lengthOf,
	oppositeAlignment,
	oppositeSide,
	sideAxisOf,
	sideOf
} from './placement.js';
import type { Placement, Side, State, Step } from './types.js';

/** The two sides along the edge of the anchor. The first is the side the panel grows to. */
function alignmentSides(state: State): [Side, Side] {
	const { placement, rects, rtl } = state;
	const alignment = alignmentOf(placement);
	const horizontal = sideAxisOf(placement) === 'y';
	let main: Side = horizontal
		? alignment === (rtl ? 'end' : 'start')
			? 'right'
			: 'left'
		: alignment === 'start'
			? 'bottom'
			: 'top';
	const length = lengthOf(horizontal ? 'x' : 'y');
	if (rects.reference[length] > rects.floating[length]) main = oppositeSide(main);
	return [main, oppositeSide(main)];
}

/**
 * Changes the placement when the panel does not fit: first to the other alignment, then to
 * the opposite side. When no placement fits, the placement with the smallest overflow stays.
 */
export function flip(options: OverflowOptions = {}): Step {
	return (state) => {
		const { placement, initialPlacement } = state;
		if (state.arrow?.alignmentOffset) return;

		const opposite = oppositeSide(initialPlacement);
		const candidates: Placement[] = alignmentOf(initialPlacement)
			? [
					initialPlacement,
					oppositeAlignment(initialPlacement),
					opposite,
					oppositeAlignment(opposite)
				]
			: [initialPlacement, opposite];

		const overflow = detectOverflow(state, options);
		const [first, second] = alignmentSides(state);
		const overflows = [overflow[sideOf(placement)], overflow[first], overflow[second]];
		const tried = [...(state.flip?.overflows || []), { placement, overflows }];
		if (overflows.every((value) => value <= 0)) return;

		const index = (state.flip?.index || 0) + 1;
		const next = candidates[index];
		if (next) {
			state.flip = { index, overflows: tried };
			return next;
		}

		// No candidate is left. The best is one that fits on its side axis, else the one with
		// the smallest total overflow.
		const best =
			tried
				.filter((entry) => entry.overflows[0] <= 0)
				.sort((a, b) => a.overflows[1] - b.overflows[1])[0]?.placement ??
			tried
				.map(
					(entry) =>
						[
							entry.placement,
							entry.overflows.filter((value) => value > 0).reduce((sum, value) => sum + value, 0)
						] as const
				)
				.sort((a, b) => a[1] - b[1])[0][0];
		if (placement !== best) return best;
	};
}

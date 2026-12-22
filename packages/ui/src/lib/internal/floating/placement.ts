import type { Alignment, Axis, Placement, Side, State } from './types.js';

const OPPOSITE: Record<Side, Side> = { left: 'right', right: 'left', top: 'bottom', bottom: 'top' };

export const sideOf = (placement: Placement) => placement.split('-')[0] as Side;
export const alignmentOf = (placement: Placement) =>
	placement.split('-')[1] as Alignment | undefined;
/** The axis that goes away from the anchor: `y` for `top` and `bottom`. */
export const sideAxisOf = (placement: Placement): Axis =>
	placement[0] === 't' || placement[0] === 'b' ? 'y' : 'x';
export const crossOf = (axis: Axis): Axis => (axis === 'x' ? 'y' : 'x');
export const lengthOf = (axis: Axis) => (axis === 'y' ? 'height' : 'width');
/** `top` and `left` are the sides where a larger offset is a smaller coordinate. */
export const isOriginSide = (side: Side) => side === 'top' || side === 'left';

export function oppositeSide<T extends Placement>(placement: T): T {
	const side = sideOf(placement);
	return (OPPOSITE[side] + placement.slice(side.length)) as T;
}

export function oppositeAlignment(placement: Placement): Placement {
	return (
		placement.includes('start')
			? placement.replace('start', 'end')
			: placement.replace('end', 'start')
	) as Placement;
}

/** Writes in the state the coordinates that its placement gives, before all steps. */
export function place(state: State): void {
	const { reference, floating } = state.rects;
	const { placement } = state;
	const side = sideOf(placement);
	const alignment = alignmentOf(placement);
	const vertical = sideAxisOf(placement) === 'y';
	const alignAxis = vertical ? 'x' : 'y';
	const length = lengthOf(alignAxis);

	let x = reference.x + reference.width / 2 - floating.width / 2;
	let y = reference.y + reference.height / 2 - floating.height / 2;
	if (side === 'top') y = reference.y - floating.height;
	else if (side === 'bottom') y = reference.y + reference.height;
	else if (side === 'right') x = reference.x + reference.width;
	else x = reference.x - floating.width;

	if (alignment) {
		// In a right-to-left panel, `start` is the right edge of a `top` or `bottom` placement.
		const shift =
			(reference[length] / 2 - floating[length] / 2) *
			(state.rtl && vertical ? -1 : 1) *
			(alignment === 'start' ? -1 : 1);
		if (vertical) x += shift;
		else y += shift;
	}

	state.x = x;
	state.y = y;
}

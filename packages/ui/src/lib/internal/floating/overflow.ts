import { clippingRect, frameOf, toViewport } from './measure.js';
import type { SideObject, State } from './types.js';

export type OverflowOptions = {
	/** The element that gives the limits. Without it, the ancestors that clip the panel do. */
	boundary?: Element | null;
	/** The gap to keep between the panel and the limits, in pixels. */
	padding?: number;
};

/**
 * How far the panel, at the coordinates of the state, goes past each side of its limits.
 * A positive number is an overflow, and a negative number is the space that stays.
 */
export function detectOverflow(
	state: State,
	{ boundary, padding = 0 }: OverflowOptions = {}
): SideObject {
	const clip = clippingRect(state, boundary);
	const frame = frameOf(state);
	const rect = toViewport(frame, {
		x: state.x,
		y: state.y,
		width: state.rects.floating.width,
		height: state.rects.floating.height
	});
	return {
		top: (clip.y - rect.y + padding) / frame.sy,
		bottom: (rect.y + rect.height - (clip.y + clip.height) + padding) / frame.sy,
		left: (clip.x - rect.x + padding) / frame.sx,
		right: (rect.x + rect.width - (clip.x + clip.width) + padding) / frame.sx
	};
}

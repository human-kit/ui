import { restingRectOf } from './resting-rect.js';
import type { FloatingAnchor } from '../primitives/floating.js';

/**
 * The anchor of the panel of a picker: the input, as wide as the field. The field goes from the
 * first to the last of the input and the other parts beside it, the trigger for example. Thus an
 * `end` placement ends where the field ends, and a `start` placement starts where it starts. The
 * height is the one of the input, which gives the distance to the panel.
 *
 * A common parent of the parts is not the answer: it can hold a label or a message, and it can be
 * as wide as the page.
 */
export function fieldAnchor(
	input: HTMLElement | null,
	...others: (HTMLElement | null)[]
): FloatingAnchor {
	const parts = others.filter((part) => part !== null);
	if (!input || !parts.length) return input;
	return {
		contextElement: input,
		getBoundingClientRect() {
			const rect = restingRectOf(input);
			let { left, right } = rect;
			for (const part of parts) {
				const box = restingRectOf(part);
				// A part that is not in the row of the input is not a part of this edge. A part with
				// `display: none` has no place.
				if (!box.width || box.bottom <= rect.top || box.top >= rect.bottom) continue;
				left = Math.min(left, box.left);
				right = Math.max(right, box.right);
			}
			return new DOMRect(left, rect.top, right - left, rect.height);
		}
	};
}

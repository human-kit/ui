import { clippingRect } from '../../internal/floating/measure.js';
import { alignmentOf, sideAxisOf, sideOf } from '../../internal/floating/placement.js';
import { RESET_RECTS, type State, type Step } from '../../internal/floating/types.js';

/** The gap to the limits of the page, the same as the default of the `floating` action. */
const PADDING = 8;
const ROW_SELECTOR = '[data-navigation-item], [data-menu-group-label]';

/**
 * The offset that puts the content of a panel, and not its border, on the line of the row that
 * opened it: the first row for a `start` placement, and the last row for an `end` one.
 */
export function rowOffset({ floating, placement }: State): number {
	const alignment = alignmentOf(placement);
	if (sideAxisOf(placement) === 'y' || !alignment) return 0;
	const css = getComputedStyle(floating);
	return alignment === 'start'
		? -parseFloat(css.borderTopWidth) - parseFloat(css.paddingTop)
		: parseFloat(css.borderBottomWidth) + parseFloat(css.paddingBottom);
}

/**
 * The offset that puts a submenu that is under or above its row on the edge of the parent panel.
 * Thus the panels of all levels have the same edges.
 */
export function parentEdgeOffset(
	{ reference, placement, rtl }: State,
	parent: HTMLElement | null
): number {
	const edge = (alignmentOf(placement) === 'start') === rtl ? 'right' : 'left';
	return parent
		? parent.getBoundingClientRect()[edge] - reference.getBoundingClientRect()[edge]
		: 0;
}

/**
 * Puts a submenu under its row, or above it, when no side of the row has room for it. On a phone it
 * went over a part of its parent and cut the words of the rows. The row stays in view next to the
 * submenu, and a tap on it is the way back.
 *
 * The panel hides a row of its parent completely or not at all: it is as wide as its parent at
 * least, and it goes on to the end of a row that it would cut.
 */
export function dropWithoutRoom(
	options: () => { gap: number; boundary: Element | null; parent: HTMLElement | null }
): Step {
	/** The size that the content gives to the panel. */
	let width = 0;
	let height = 0;

	return (state) => {
		const { floating, reference, rects, placement } = state;
		const { style } = floating;
		const { gap, boundary, parent } = options();
		const row = reference.getBoundingClientRect();
		const limits = clippingRect(state, boundary);

		if (sideAxisOf(placement) === 'x') {
			// The choice needs the size of the content, not the one of an earlier pass.
			if (style.minWidth) {
				style.minWidth = style.minHeight = style.boxSizing = '';
				return RESET_RECTS;
			}
			({ width, height } = rects.floating);
			const room = Math.max(row.left - limits.x, limits.x + limits.width - row.right);
			if (room - gap - PADDING >= width) return;
			return (state.initialPlacement = 'bottom-start');
		}

		const above = sideOf(placement) === 'top';
		const edge = above ? row.top - height : row.bottom + height;
		const limit = parent?.getBoundingClientRect();
		let full = height;
		for (const item of parent?.querySelectorAll(ROW_SELECTOR) ?? []) {
			const { top, bottom } = item.getBoundingClientRect();
			// One pixel of tolerance: a row that only touches the edge is not cut.
			if (limit && top < edge - 1 && bottom > edge + 1) {
				full += above ? edge - Math.max(top, limit.top) : Math.min(bottom, limit.bottom) - edge;
			}
		}
		const minWidth = `${Math.min(Math.max(width, (limit ?? row).width), limits.width - 2 * PADDING)}px`;
		const minHeight = full > height ? `${full}px` : '';
		if (style.minWidth === minWidth && style.minHeight === minHeight) return;
		Object.assign(style, { minWidth, minHeight, boxSizing: 'border-box' });
		return RESET_RECTS;
	};
}

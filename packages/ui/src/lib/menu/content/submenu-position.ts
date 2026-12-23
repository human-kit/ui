import { clippingRect } from '../../internal/floating/measure.js';
import { alignmentOf, sideAxisOf, sideOf } from '../../internal/floating/placement.js';
import { RESET_RECTS, type State, type Step } from '../../internal/floating/types.js';

/** The gap to the limits of the page, the same as the default of the `floating` action. */
const PADDING = 8;

type StyleName = 'minWidth' | 'minHeight' | 'boxSizing';

/**
 * How far a panel moves along its row. At the side of the row it is the border and the padding of
 * the panel, thus its first row (the last one for an `end` placement) is on the line of that row.
 * Under or above the row, it goes to the edge of the parent: the panels of all levels are in line.
 */
export function rowOffset(
	{ floating, reference, placement, rtl }: State,
	parent?: HTMLElement | null
): number {
	const alignment = alignmentOf(placement);
	const isStart = alignment === 'start';
	if (parent) {
		const edge = isStart === rtl ? 'right' : 'left';
		return parent.getBoundingClientRect()[edge] - reference.getBoundingClientRect()[edge];
	}
	if (!alignment || sideAxisOf(placement) === 'y') return 0;
	const css = getComputedStyle(floating);
	const side = isStart ? 'Top' : 'Bottom';
	const inset = parseFloat(css[`border${side}Width`]) + parseFloat(css[`padding${side}`]);
	return isStart ? -inset : inset;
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
	getOptions: () => {
		gap: number;
		boundary: Element | null;
		parent: HTMLElement | null | undefined;
	}
): Step {
	/** The size that the content and the styles of the consumer give to the panel. */
	let width = 0;
	let height = 0;
	/** The inline styles that this step wrote: the name, the value before, and the new one. */
	let own: Array<[name: StyleName, before: string, written: string]> = [];
	/** The sizes of the last pass. A style that is read back can have fewer digits. */
	let last = '';

	return (state) => {
		const { floating, reference, rects, placement } = state;
		const { style } = floating;
		const { gap, boundary, parent } = getOptions();
		const row = reference.getBoundingClientRect();
		const limits = clippingRect(state, boundary);
		const isAtSide = sideAxisOf(placement) === 'x';
		let sizes = '';
		let next: Array<[StyleName, string]> = [];

		if (isAtSide && !last) {
			({ width, height } = rects.floating);
			const room = Math.max(row.left - limits.x, limits.x + limits.width - row.right);
			if (room - gap - PADDING >= width) return;
			return (state.initialPlacement = 'bottom-start');
		}
		// At the side, the choice needs the size without the styles of an earlier pass.
		if (!isAtSide) {
			const above = sideOf(placement) === 'top';
			const edge = above ? row.top - height : row.bottom + height;
			let minHeight = height;
			for (const item of parent!.querySelectorAll('[data-navigation-item]')) {
				const { top, bottom } = item.getBoundingClientRect();
				// One pixel of tolerance: a row that only touches the edge is not cut.
				if (top < edge - 1 && bottom > edge + 1) {
					minHeight += above
						? edge - Math.max(top, limits.y + PADDING)
						: Math.min(bottom, limits.y + limits.height - PADDING) - edge;
				}
			}
			const minWidth = Math.min(
				Math.max(width, parent!.getBoundingClientRect().width),
				limits.width - 2 * PADDING
			);
			sizes = `${minWidth} ${minHeight}`;
			if (last === sizes) return;
			next = [
				['minWidth', `${minWidth}px`],
				// Only for a row that is cut: a panel that is higher than its room must scroll.
				['minHeight', minHeight > height ? `${minHeight}px` : ''],
				['boxSizing', 'border-box']
			];
		}
		last = sizes;
		for (const [name, before, written] of own) {
			// A different value is a new one of the consumer.
			if (style[name] === written) style[name] = before;
		}
		own = next.map(([name, value]) => {
			const before = style[name];
			style[name] = value || before;
			return [name, before, style[name]];
		});
		return RESET_RECTS;
	};
}

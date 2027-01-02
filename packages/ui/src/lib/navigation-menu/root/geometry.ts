import { restingRectOf } from '../../internal/resting-rect.js';

export type Box = { left: number; top: number; width: number; height: number };

/**
 * The box of `element` in the coordinates of an absolutely positioned `placed` element. They stay
 * the same while the page scrolls, thus a consumer can animate them.
 */
export function boxRelativeTo(element: Element, placed: HTMLElement): Box {
	const parent = placed.offsetParent;
	// A static `<body>` is the offset parent of an element that the page itself positions.
	const isPage = !parent || getComputedStyle(parent).position === 'static';
	const host = isPage ? document.documentElement : parent;
	const origin = host.getBoundingClientRect();
	const { left, top, width, height } = restingRectOf(element);
	return {
		left: left - origin.left - (isPage ? 0 : host.clientLeft - host.scrollLeft),
		top: top - origin.top - (isPage ? 0 : host.clientTop - host.scrollTop),
		width,
		height
	};
}

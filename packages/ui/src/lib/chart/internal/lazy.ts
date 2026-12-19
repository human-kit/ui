import type { ChartPointState, ChartSeries } from '../root/context.js';

/**
 * A series with hidden points (a radius of 0) and more points than this has an element only for
 * the points in use. A user does not go through that many points one by one without the keys,
 * and the elements of the hidden points are most of the cost of a long line.
 */
export const LAZY_FROM = 50;

/**
 * The indexes of the points of a series that have an element, in the order of the series. They
 * are all of the points, or for a long series with hidden points only the points in use: the tab
 * stop, the point that has the focus and the selected point.
 */
export function shownPoints(
	state: ChartPointState,
	prefix: string,
	si: number,
	s: ChartSeries,
	r: number
): number[] {
	const n = s.points.length;
	if (r > 0 || n <= LAZY_FROM) return [...s.points.keys()];
	const start = `${prefix}-${si}-`;
	const { key, series } = state.selected;
	const used = [state.tabStop, state.focusedId].map((id) =>
		id?.startsWith(start) ? +id.slice(start.length) : -1
	);
	if (series === s.name) used.push(s.points.findIndex((p) => p.key === key));
	return [...new Set(used)].filter((i) => i >= 0 && i < n).sort((a, b) => a - b);
}

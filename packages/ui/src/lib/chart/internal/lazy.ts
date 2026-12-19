import type { ChartPoint, ChartPointState, ChartSeries } from '../root/context.js';

/**
 * A series with hidden points (a radius of 0) and more points than this has an element only for
 * the points in use. A user does not go through that many points one by one without the keys,
 * and the elements of the hidden points are most of the cost of a long line.
 */
export const LAZY_FROM = 50;

/** For each series by its name: its points at the last call, and the keys that had an element. */
export type ShownPoints = Map<string, [points: ChartPoint[], keys: unknown[]]>;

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
	r: number,
	memo: ShownPoints
): number[] {
	const { points, name } = s;
	const all = [...points.keys()];
	if (r > 0 || points.length <= LAZY_FROM) return all;
	const start = `${prefix}-${si}-`;
	const { key, series } = state.selected;
	const used = [state.tabStop, state.focusedId].map((id) =>
		id?.startsWith(start) ? +id.slice(start.length) : -1
	);
	// With new data, a point that had an element keeps it at its new place. The root finds the
	// element of the tab stop there, reads its new id, and the focus stays in the element.
	const [before, keys] = memo.get(name) ?? [];
	const out = all.filter(
		(i) =>
			used.includes(i) ||
			(series === name && points[i].key === key) ||
			(before !== points && keys?.includes(points[i].key))
	);
	memo.set(name, [points, out.map((i) => points[i].key)]);
	return out;
}

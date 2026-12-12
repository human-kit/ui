import type { ChartPoint, ChartSeries, ChartValue } from '../root/context.js';
import { read, type Channel } from './channel.js';
import { dev } from '../../internal/environment.js';

/**
 * Whether a value can have a position: a category, a valid date, or a finite number. `null`,
 * `undefined` and other types have no position: they are not zero.
 */
export function isValue(value: unknown): value is ChartValue {
	if (typeof value === 'string') return true;
	return (typeof value === 'number' || value instanceof Date) && Number.isFinite(+value);
}

/**
 * The rows as series of points, in the order of their first appearance. A row without a valid x
 * or y value has no point: it is a gap in a line, and it takes no focus. Without a series channel,
 * all of the rows are one series with the name `fallback`.
 *
 * The `key` channel identifies a point across updates. Without it, the key is the row index. When
 * two points of a series have the same key, the points of that series use their row index as the
 * key.
 *
 * With a `cache` from the last call, a row that gives the same point again keeps its point object,
 * thus an update that adds one row does not make all of the points again.
 */
export function groupRows<T>(
	rows: readonly T[],
	x: Channel<T, ChartValue> | undefined,
	y: Channel<T, ChartValue> | undefined,
	series: Channel<T, string> | undefined,
	fallback = '',
	key?: Channel<T, ChartValue>,
	cache?: WeakMap<object, ChartPoint<T>>
): ChartSeries<T>[] {
	const out = new Map<string, ChartSeries<T>>();
	// The series that have a row without a value after their last point.
	const open = new Set<string>();
	if (!x || !y) return [];
	rows.forEach((datum, index) => {
		const name = series ? String(read(series, datum, index) ?? '') : fallback;
		const [xv, yv] = [read(x, datum, index), read(y, datum, index)];
		let group = out.get(name);
		if (!isValue(xv) || !isValue(yv)) {
			if (group?.points.length) open.add(name);
			return;
		}
		const pointKey = key ? (read(key, datum, index)?.valueOf() as string | number) : index;
		const cached = cache && typeof datum === 'object' && datum ? cache.get(datum) : undefined;
		const point =
			cached &&
			cached.index === index &&
			cached.key === pointKey &&
			cached.series === name &&
			cached.x === xv &&
			cached.y === yv
				? cached
				: { datum, index, key: pointKey, series: name, x: xv, y: yv };
		if (cache && point !== cached && typeof datum === 'object' && datum) cache.set(datum, point);
		if (!group) out.set(name, (group = { name, points: [], breaks: [] }));
		if (open.delete(name)) group.breaks.push(group.points.length);
		group.points.push(point);
	});
	for (const group of out.values()) {
		if (new Set(group.points.map((p) => p.key)).size < group.points.length) {
			if (dev) {
				console.warn(
					`Chart: two points of the series "${group.name}" have the same key. The chart uses the row index as the key of this series. Give a \`key\` channel with a value that is unique in each series.`
				);
			}
			// New objects: a point of the cache can be in the hands of the consumer.
			group.points = group.points.map((p) => ({ ...p, key: p.index }));
		}
	}
	return [...out.values()];
}

/** A key of a value for a stack: the same category, date or number gives the same key. */
export function stackKey(value: ChartValue): string | number {
	return typeof value === 'string' ? value : +value;
}

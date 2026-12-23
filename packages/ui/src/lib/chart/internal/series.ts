import type { ChartMissing, ChartSeries, ChartSeriesList, ChartValue } from '../root/context.js';
import { read, type Channel } from './channel.js';
import { dev } from '../../internal/environment.js';

/**
 * Whether a value can have a position: a category, a valid date, or a finite number. `null`,
 * `undefined` and other types have no position: they are not zero.
 */
export function isValue(value: unknown): value is ChartValue {
	return (
		typeof value === 'string' ||
		((typeof value === 'number' || value instanceof Date) && Number.isFinite(+value))
	);
}

/**
 * The rows as series of points, in the order of their first appearance. A row without a valid x
 * or y value has no point: it is a gap in a line, and it takes no focus. It goes in `missing`, for
 * the data table. Without a series channel, all of the rows are one series with the name `fallback`.
 *
 * The `key` channel identifies a point across updates. Without it, the key is the row index. When
 * two points of a series have the same key, the points of that series use their row index as the
 * key.
 */
export function groupRows<T>(
	rows: readonly T[],
	x: Channel<T, ChartValue> | undefined,
	y: Channel<T, ChartValue> | undefined,
	series: Channel<T, string> | undefined,
	fallback = '',
	key?: Channel<T, ChartValue>
): ChartSeriesList<T> {
	const missing: ChartMissing[] = [];
	const out = new Map<string, ChartSeries<T>>();
	// The series that have a row without a value after their last point.
	const open = new Set<string>();
	if (!x || !y) return [];
	rows.forEach((datum, index) => {
		const name = series ? String(read(series, datum, index) ?? '') : fallback;
		const [xv, yv] = [read(x, datum, index), read(y, datum, index)];
		let group = out.get(name);
		const point = {
			datum,
			index,
			key: key ? (read(key, datum, index)?.valueOf() as string | number) : index,
			series: name,
			x: xv as ChartValue,
			y: yv as ChartValue
		};
		if (!isValue(xv) || !isValue(yv)) {
			if (group) open.add(name);
			missing.push(point);
			return;
		}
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
			for (const p of group.points) p.key = p.index;
		}
	}
	return Object.assign([...out.values()], { missing });
}

/**
 * Gives each point its row index as its key when two points have the same key. A mark that makes
 * its own points uses it.
 */
export function uniqueKeys(points: { key: string | number; index: number }[]) {
	if (new Set(points.map((p) => p.key)).size === points.length) return;
	if (dev) {
		console.warn(
			'Chart: two points have the same key. The chart uses the row index as the key of each point. Give a `key` channel with a value that is unique.'
		);
	}
	for (const p of points) p.key = p.index;
}

/**
 * Gives the rows without a point to `series`, for a mark that makes its series again from `rows`.
 * A mark that shows one series has only the rows of that one.
 */
export function withMissing<T>(
	series: ChartSeries<T>[],
	rows: ChartSeriesList<T>,
	single = false
): ChartSeriesList<T> {
	const [first] = series;
	const missing = rows.missing?.filter((p) => !single || !first || p.series === first.name);
	return Object.assign(series, { missing });
}

/**
 * The points of all of the series in the order of the data. A band scale has its categories in the
 * order of their first appearance, and that order must not change with the series.
 */
export const inDataOrder = <P extends { index: number }>(groups: { points: P[] }[]) =>
	groups.flatMap((s) => s.points).sort((a, b) => a.index - b.index);

/** A key of a value for a stack: the same category, date or number gives the same key. */
export function stackKey(value: ChartValue): string | number {
	return typeof value === 'string' ? value : +value;
}

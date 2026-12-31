import { read, type Channel } from '../internal/channel.js';

/** The settings of `boxes`. */
export type BoxesOptions<T> = {
	/** The channel of the group of a row. Each group makes one box. */
	by: Channel<T, string>;
	/** The channel of the value of a row. A row without a finite value is not used. */
	value: Channel<T, number>;
	/**
	 * How far a whisker can go from the box, as a multiple of the height of the box. Values out of
	 * the whiskers are outliers. The default is 1.5. With `Infinity`, there are no outliers.
	 */
	whisker?: number;
};

/** The five numbers of a box plot, for one group of rows. */
export type Box<T> = {
	/** The name of the group. */
	group: string;
	/** The smallest value that is not an outlier: the end of the low whisker. */
	low: number;
	/** The first quartile: a quarter of the values are below it. */
	q1: number;
	/** The median: half of the values are below it. */
	median: number;
	/** The third quartile: a quarter of the values are above it. */
	q3: number;
	/** The largest value that is not an outlier: the end of the high whisker. */
	high: number;
	/** The number of values. */
	count: number;
	/** The values out of the whiskers, from the smallest to the largest. */
	outliers: number[];
	/** The rows of the group with a value, in the order of the data. */
	rows: T[];
};

/**
 * The value at a fraction of sorted values, with a straight line between the two nearest values.
 * An empty list gives `NaN`.
 */
export function quantile(sorted: readonly number[], fraction: number): number {
	const at = (sorted.length - 1) * Math.min(Math.max(fraction, 0), 1);
	const [a, b] = [sorted[Math.floor(at)], sorted[Math.ceil(at)]];
	if (a === undefined) return NaN;
	// Equal neighbours stay exact, and the two products do not overflow.
	return a === b ? a : a * (1 - (at % 1)) + b * (at % 1);
}

/** Makes the five numbers of a box plot for each group of rows, in the order of the data. */
export function boxes<T>(
	rows: readonly T[],
	{ by, value, whisker = 1.5 }: BoxesOptions<T>
): Box<T>[] {
	const groups = new Map<string, { rows: T[]; values: number[] }>();
	rows.forEach((row, index) => {
		const group = read(by, row, index);
		const v = read(value, row, index);
		if (group == null || typeof v !== 'number' || !Number.isFinite(v)) return;
		let entry = groups.get(String(group));
		if (!entry) groups.set(String(group), (entry = { rows: [], values: [] }));
		entry.rows.push(row);
		entry.values.push(v);
	});
	return [...groups].map(([group, entry]) => {
		const values = entry.values.sort((a, b) => a - b);
		const [q1, median, q3] = [0.25, 0.5, 0.75].map((fraction) => quantile(values, fraction));
		const reach = whisker === Infinity ? whisker : (q3 - q1) * whisker;
		const inside = values.filter((v) => v >= q1 - reach && v <= q3 + reach);
		return {
			group,
			// A quartile between two values can be out of the last value that is not an outlier.
			low: Math.min(inside[0] ?? q1, q1),
			q1,
			median,
			q3,
			high: Math.max(inside[inside.length - 1] ?? q3, q3),
			count: values.length,
			outliers: values.filter((v) => v < q1 - reach || v > q3 + reach),
			rows: entry.rows
		};
	});
}

import { read, type Channel } from '../internal/channel.js';
import { numberFormatter, type NumberFormat } from '../internal/texts.js';
import { extent } from '../scales/color.js';
import { nice, ticks } from '../scales/linear.js';

/** The settings of `bin`. */
export type BinOptions<T> = {
	/** The channel of the value of a row. A row without a finite value is in no bin. */
	value: Channel<T, number>;
	/**
	 * About how many bins to make, or the limits between the bins. Without it, the number of bins
	 * comes from the number of rows. The limits that the function makes are round values.
	 */
	bins?: number | readonly number[];
	/** The values at the two ends. A row out of them is in no bin. */
	domain?: readonly [number, number];
	/** The format of the limits in the labels. */
	format?: NumberFormat;
	/** The locale of the labels. The default is the locale of the page. */
	locale?: string;
};

/** A bin of a histogram: the rows with a value from `x0` to `x1`. */
export type Bin<T> = {
	/** The start of the bin. The bin includes it. */
	x0: number;
	/** The end of the bin. Only the last bin includes it. */
	x1: number;
	/** The two ends as text, for example "10 – 20". It is the category of the bar. */
	label: string;
	/** The number of rows. */
	count: number;
	/** The rows, in the order of the data. */
	rows: T[];
};

/**
 * Puts the rows into bins for a histogram. The bins are next to each other, thus each row with a
 * value in the domain is in one bin only. A bin without rows stays, with the count 0.
 */
export function bin<T>(rows: readonly T[], options: BinOptions<T>): Bin<T>[] {
	const { value, bins, domain, format, locale } = options;
	const values = rows.map((row, i) => read(value, row, i));
	const valid = values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
	if (!valid.length && !domain && typeof bins !== 'object') return [];

	// The rule of Sturges: one more bin each time the number of rows doubles.
	const count = typeof bins === 'number' ? Math.max(1, bins) : Math.log2(valid.length || 1) + 1;
	const [min, max] = domain ? [...domain].sort((a, b) => a - b) : extent(valid);
	let limits: number[];
	if (typeof bins === 'object') {
		limits = [...new Set(bins)].sort((a, b) => a - b);
	} else {
		const [start, stop] = domain ? [min, max] : nice([min, max], count);
		// The ends of a domain from the consumer can be between two round values. A tick at an end
		// can have a rounding error, and then it is not a limit of its own.
		const margin = (stop - start) * 1e-9;
		const inner = ticks(start, stop, count).filter((v) => v > start + margin && v < stop - margin);
		limits = [...new Set([start, ...inner, stop])];
	}
	if (limits.length === 1) limits.push(limits[0]);

	// Two small bins must not have the same label: write as many decimals as the bins have.
	const width = Math.min(...limits.slice(1).map((x1, i) => x1 - limits[i])) || 1;
	const digits = Math.min(20, Math.max(0, Math.ceil(-Math.log10(width))) + 1);
	const text = numberFormatter(format ?? { maximumFractionDigits: digits }, locale);
	const out = limits.slice(1).map((x1, i): Bin<T> => {
		const x0 = limits[i];
		return {
			x0,
			x1,
			label: x0 === x1 ? text(x0) : `${text(x0)} – ${text(x1)}`,
			count: 0,
			rows: []
		};
	});
	const last = limits.length - 1;
	rows.forEach((row, index) => {
		const v = values[index];
		if (typeof v !== 'number' || !(v >= limits[0] && v <= limits[last])) return;
		// The last limit that is not after the value.
		let [lo, hi] = [0, last - 1];
		while (lo < hi) {
			const middle = (lo + hi + 1) >> 1;
			if (limits[middle] <= v) lo = middle;
			else hi = middle - 1;
		}
		out[lo].rows.push(row);
		out[lo].count++;
	});
	return out;
}

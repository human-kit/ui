import { read, type Channel } from '../internal/channel.js';

/** The settings of `waterfall`. */
export type WaterfallOptions<T> = {
	/** The channel of the change of a row. */
	value: Channel<T, number>;
	/**
	 * The channel that tells whether a row is a total. A total starts at zero and ends at the sum of
	 * the changes before it. Its own value is not used.
	 */
	total?: Channel<T, boolean>;
};

/** A row with the start and the end of its span. */
export type WaterfallRow<T> = T & {
	start: number;
	end: number;
	/** Whether the row is a total. */
	total: boolean;
};

/**
 * Adds the start and the end of each step to the rows of a waterfall chart. Each step starts where
 * the step before it ends. A row without a finite value changes nothing: its span is empty.
 */
export function waterfall<T>(
	rows: readonly T[],
	{ value, total }: WaterfallOptions<T>
): WaterfallRow<T>[] {
	let sum = 0;
	return rows.map((row, index) => {
		if (total && read(total, row, index)) return { ...row, start: 0, end: sum, total: true };
		const change = read(value, row, index);
		const start = sum;
		if (typeof change === 'number' && Number.isFinite(change)) sum += change;
		return { ...row, start, end: sum, total: false };
	});
}

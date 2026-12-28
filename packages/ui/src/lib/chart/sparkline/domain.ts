import type { Channel } from '../internal/channel.js';
import { numbers } from './model.js';
import type { SparklineValue } from './types.js';

/**
 * The smallest and the largest value of all the series. Give it as `yScale.domain` to each
 * sparkline, thus all of them have one scale. It is `undefined` when no series has a value.
 */
export function sparklineDomain<P>(
	series: Iterable<readonly P[] | null | undefined>,
	...[y]: [P] extends [SparklineValue] ? [y?: undefined] : [y: Channel<P, number>]
): [number, number] | undefined {
	let lo = Infinity;
	let hi = -Infinity;
	for (const values of series)
		for (const v of numbers(values, y as Channel<P, number> | undefined)) {
			if (v === null) continue;
			if (v < lo) lo = v;
			if (v > hi) hi = v;
		}
	return lo <= hi ? [lo, hi] : undefined;
}

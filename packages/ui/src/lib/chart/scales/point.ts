import { scaleBand } from './band.js';
import type { Scale, ScaleSettings } from './types.js';

/**
 * A scale that puts each category at one position, without a band. Its kind is `band`, because its
 * values are categories.
 */
export type PointScale = Scale & { readonly kind: 'band' };

/**
 * Makes a point scale. The first category is at the start of the range and the last one is at the
 * end, thus a line goes from one edge to the other. `settings.padding` is the space at each end,
 * as a fraction of the distance between two categories. The default is 0.
 */
export function scalePoint(
	domain: readonly [number, number],
	range: readonly [number, number],
	settings: ScaleSettings = { categories: [] }
): PointScale {
	const { categories, padding = 0 } = settings;
	const last = categories.length - 1;
	const [r0, r1] = range;
	const step = last > 0 ? (r1 - r0) / (last + 2 * padding) : 0;
	const start = step ? r0 + step * padding : (r0 + r1) / 2;
	// The categories, the ticks and the formats are those of a band scale.
	const {
		kind,
		domain: indexes,
		ticks,
		tickFormat,
		valueFormat,
		nice
	} = scaleBand(domain, range, settings);
	return Object.assign((index: number) => start + step * index, {
		kind,
		domain: indexes,
		range,
		bandwidth: 0,
		invert: (position: number) =>
			step ? Math.max(0, Math.min(last, Math.round((position - start) / step))) : 0,
		ticks,
		tickFormat,
		valueFormat,
		nice
	});
}

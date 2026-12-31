import { dev } from '../../internal/environment.js';
import { exactFormat, numberFormat } from '../internal/number.js';
import { ticks as linearTicks } from './linear.js';
import type { FormatOptions, Scale } from './types.js';

/** A scale that gives the same distance to each multiplication by ten. */
export type LogScale = Scale & { readonly kind: 'log' };

/** The start of the domain, as a fraction of its end, when the domain has zero in it. */
const FLOOR = 1e-3;

/** A domain above zero, in ascending order. The logarithm of zero is not a number. */
function positive([a, b]: readonly [number, number]): [number, number] {
	const [lo, hi] = [Math.min(a, b), Math.max(a, b)];
	// A chart without values has no domain, and then the scale has no ticks.
	if (lo > 0 || isNaN(lo)) return [lo, hi];
	return hi > 0 ? [hi * FLOOR, hi] : [1, 10];
}

/** The powers of ten from `lo` to `hi`, each multiplied by the factors. */
function decades(lo: number, hi: number, factors: number[], step = 1): number[] {
	const out: number[] = [];
	const first = Math.floor(Math.log10(lo) + 1e-9);
	for (let power = first; power <= Math.log10(hi) + 1e-9; power += step) {
		for (const factor of factors) {
			// A text of the number is exact: 10 ** -3 can have a rounding error, and "1e-3" has none.
			const value = Number(`${factor}e${power}`);
			if (value >= lo * (1 - 1e-9) && value <= hi * (1 + 1e-9)) out.push(value);
		}
	}
	return out;
}

/** Round values from `lo` to `hi`, with about `count` of them. */
function logTicks(lo: number, hi: number, count: number): number[] {
	if (!(count > 0) || !Number.isFinite(hi / lo)) return [];
	const span = Math.log10(hi / lo);
	if (span > count) return decades(lo, hi, [1], Math.ceil(span / count));
	// Less than one power of ten is almost a straight line: use the ticks of a linear scale.
	if (span < 1) return linearTicks(lo, hi, count);
	for (const factors of [
		[1, 2, 3, 4, 5, 6, 7, 8, 9],
		[1, 2, 5],
		[1, 3]
	]) {
		const out = decades(lo, hi, factors);
		if (out.length <= count) return out;
	}
	return decades(lo, hi, [1]);
}

/**
 * Makes a logarithmic scale from `domain` to `range`, for values above zero. Give `zero: false`
 * with it on an axis that starts at zero without a setting. A value that is not above zero is at
 * the start of the scale.
 */
export function scaleLog(
	domain: readonly [number, number],
	range: readonly [number, number]
): LogScale {
	const [lo, hi] = positive(domain);
	if (dev && Math.min(...domain) <= 0) {
		console.warn(
			'scaleLog: the domain is not above zero. Give `zero: false` with the scale, and remove the values that are not above zero.'
		);
	}
	const reverse = domain[1] < domain[0];
	const [d0, d1] = reverse ? [hi, lo] : [lo, hi];
	const [r0, r1] = range;
	const span = Math.log(d1) - Math.log(d0);
	const k = span ? (r1 - r0) / span : 0;
	const scale = (value: number) =>
		// An empty domain puts every value in the middle of the range.
		span ? r0 + (Math.log(value > 0 ? value : lo) - Math.log(d0)) * k : (r0 + r1) / 2;
	return Object.assign(scale, {
		kind: 'log' as const,
		domain: [d0, d1] as const,
		range,
		bandwidth: 0,
		invert: (position: number) => (k ? d0 * Math.exp((position - r0) / k) : d0),
		ticks(count = 10) {
			const out = logTicks(lo, hi, count);
			return reverse ? out.reverse() : out;
		},
		tickFormat(_count?: number, locale?: string) {
			// The ticks have different sizes, thus each one has only the digits that it needs.
			const format = new Intl.NumberFormat(locale, { maximumSignificantDigits: 6 });
			return (value: number) => format.format(value);
		},
		valueFormat(_values: number[], locale?: string, options?: FormatOptions) {
			// The values are of very different sizes: a small one does not read "0".
			if (!options) return exactFormat((max) => numberFormat(locale, 0, max), 3);
			const format = new Intl.NumberFormat(locale, options as Intl.NumberFormatOptions);
			return (value: number) => format.format(value);
		},
		nice(): [number, number] {
			// A rounding error does not add a power of ten: 1000 stays 1000.
			const start = Number(`1e${Math.floor(Math.log10(lo) + 1e-9)}`);
			const stop = Number(`1e${Math.ceil(Math.log10(hi) - 1e-9)}`);
			return reverse ? [stop, start] : [start, stop];
		}
	});
}

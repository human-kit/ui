import { exactFormat, numberFormat } from '../internal/number.js';
import type { FormatOptions, Scale } from './types.js';

/** A scale that maps numbers to positions in proportion. */
export type LinearScale = Scale & { readonly kind: 'linear' };

/**
 * The distance between two ticks: 1, 2 or 5 times a power of ten, so that about `count` ticks
 * cover the span.
 */
export function tickStep(start: number, stop: number, count = 10): number {
	const raw = Math.abs(stop - start) / Math.max(1, count);
	const power = 10 ** Math.floor(Math.log10(raw));
	// The step nearest to `raw` in proportion: the limit between 1 and 2 is the root of 2.
	const error = (raw / power) ** 2;
	const factor = error >= 50 ? 10 : error >= 10 ? 5 : error >= 2 ? 2 : 1;
	return factor * power;
}

/** Round values from `start` to `stop`, about `count` of them. */
export function ticks(start: number, stop: number, count = 10): number[] {
	if (!(count > 0) || !Number.isFinite(stop - start)) return [];
	if (start === stop) return [start];
	if (stop < start) return ticks(stop, start, count).reverse();
	const step = tickStep(start, stop, count);
	// Integer multiples avoid the drift of repeated additions (0.1 + 0.2).
	const first = Math.ceil(start / step);
	const last = Math.floor(stop / step);
	// A step below 1 divides: 0.1 is exact as 1 / 10, not as 1 * 0.1.
	const inverse = Math.round(1 / step);
	const out: number[] = [];
	for (let i = first; i <= last; i++) out.push(step < 1 ? i / inverse : i * step);
	return out;
}

/** Extends the domain to round values, so that the first and the last tick are at the ends. */
export function nice(domain: readonly [number, number], count = 10): [number, number] {
	let [start, stop] = domain;
	if (stop < start) return nice([stop, start], count).reverse() as [number, number];
	if (start === stop || !Number.isFinite(stop - start)) return [start, stop];
	// Two passes: the first extension can change the step.
	for (let i = 0; i < 2; i++) {
		const step = tickStep(start, stop, count);
		start = Math.floor(start / step) * step;
		stop = Math.ceil(stop / step) * step;
	}
	return [start, stop];
}

/** Makes a linear scale from `domain` to `range`. */
export function scaleLinear(
	domain: readonly [number, number],
	range: readonly [number, number]
): LinearScale {
	const [d0, d1] = domain;
	const [r0, r1] = range;
	// An empty domain puts every value in the middle of the range.
	const span = d1 - d0;
	const k = span ? (r1 - r0) / span : 0;
	const scale = (value: number) => (span ? r0 + (value - d0) * k : (r0 + r1) / 2);
	// The decimals of the step between two ticks: 1 for a step of 0.5, 0 for a step of 2. One value
	// alone has no step, thus its own size says how small it is. `Intl` takes 20 decimals at most.
	const decimals = (count?: number) =>
		Math.min(
			19,
			Math.max(0, -Math.floor(Math.log10(tickStep(d0, d1, count) || Math.abs(d0) / 10 || 1)))
		);
	return Object.assign(scale, {
		kind: 'linear' as const,
		domain,
		range,
		bandwidth: 0,
		invert: (position: number) => (k ? d0 + (position - r0) / k : d0),
		ticks: (count?: number) => ticks(d0, d1, count),
		tickFormat(count?: number, locale?: string) {
			// As many decimals as the step has, and not more: 0.5 shows as "0.5", 2 as "2".
			const digits = decimals(count);
			return numberFormat(locale, span && digits, digits);
		},
		valueFormat(_values: number[], locale?: string, options?: FormatOptions) {
			// A value is more precise than its axis, and a small one more than the large ones: it must
			// not have the name "0".
			if (!options) {
				return exactFormat(
					(max) => numberFormat(locale, 0, max),
					Math.max(3, decimals() + 1),
					3,
					Math.max(Math.abs(d0), Math.abs(d1))
				);
			}
			const format = new Intl.NumberFormat(locale, options as Intl.NumberFormatOptions);
			return (value: number) => format.format(value);
		},
		nice: (count?: number) => nice(domain, count)
	});
}

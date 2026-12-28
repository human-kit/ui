/** How a new total of some values goes to each value. No rounding error stays: the parts add to the total. */
import type { SpreadMode } from '../user-columns.js';

/** The digits after the decimal point, 6 at most. */
function digits(value: number): number {
	for (let d = 0; d < 6; d++)
		if (Math.abs(value * 10 ** d - Math.round(value * 10 ** d)) < 1e-7) return d;
	return 6;
}

/**
 * The new values for the total `total`. `'proportional'` keeps the part of each value, and is `'equal'`
 * when the values add to zero. The parts have no more decimals than the values and the total have.
 */
export function spread(
	values: readonly (number | null)[],
	total: number,
	mode: SpreadMode,
	decimals?: number
): number[] {
	const n = values.length;
	if (!n) return [];
	let before = 0;
	let places = digits(total);
	for (const v of values) {
		before += v ?? 0;
		if (v !== null) places = Math.max(places, digits(v));
	}
	if (decimals !== undefined) places = decimals;
	const scale = 10 ** places;
	const exact =
		mode === 'proportional' && Math.abs(before) > 1e-9
			? values.map((v) => (((v ?? 0) * total) / before) * scale)
			: values.map(() => (total / n) * scale);
	// The units that the parts lose when they are cut go to the parts that lost the most.
	const parts = exact.map((v) => Math.floor(v + 1e-7));
	let rest = Math.round(total * scale) - parts.reduce((a, b) => a + b, 0);
	const order = parts
		.map((_, i) => i)
		.sort((a, b) => exact[b] - parts[b] - (exact[a] - parts[a]) || a - b);
	for (let k = 0; rest > 0; k++, rest--) parts[order[k % n]]++;
	return parts.map((p) => p / scale);
}

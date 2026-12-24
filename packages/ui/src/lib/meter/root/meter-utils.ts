import { clampProgressValue as clamp } from '../../progress/root/progress-utils.js';

/** How good the value is: in the best part of the range, next to it, or far from it. */
export type MeterStatus = 'optimum' | 'suboptimum' | 'critical';

/**
 * The status of a value, from the rules of the HTML `<meter>` element.
 *
 * `low` and `high` cut the range in three parts, and the part that holds `optimum` is the best
 * one. When it is the middle one, the two others are `suboptimum`. When it is at an end, the
 * middle one is `suboptimum`, and the other end is `critical`.
 */
export function getMeterStatus(
	value: number,
	min: number,
	max: number,
	low = min,
	high = max,
	optimum = min + (max - min) / 2
): MeterStatus {
	low = clamp(low, min, max);
	high = clamp(high, low, max);
	if (optimum < low) return value <= low ? 'optimum' : value <= high ? 'suboptimum' : 'critical';
	if (optimum > high) return value >= high ? 'optimum' : value >= low ? 'suboptimum' : 'critical';
	return value >= low && value <= high ? 'optimum' : 'suboptimum';
}

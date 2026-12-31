import type { ChartColorStep } from '../root/context.js';
import { scaleColor, type ColorScale } from '../scales/color.js';

/** The widths of a step that a reader counts with, as parts of a power of ten. */
const ROUND = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

/**
 * The limits between `count` steps, at round numbers. Of the round widths, it takes the one whose
 * steps are the nearest to equal ones: the first and the last step take the rest of the domain.
 */
function roundLimits(min: number, max: number, count: number, whole: boolean): number[] {
	const equal = (max - min) / count;
	const limits = Array.from({ length: count - 1 }, (_, i) => min + equal * (i + 1));
	// Two limits can be at one whole number. A step then has one number or more.
	if (whole && equal < 5) return [...new Set(limits.map((limit) => Math.ceil(limit)))];
	const power = 10 ** Math.floor(Math.log10(equal));
	let best = Infinity;
	let found = limits;
	for (const part of ROUND) {
		const width = part * power;
		// With zero in the middle of the domain, the limits are the same on its two sides.
		const middle = (min + max) / 2 / width;
		const first = middle ? Math.round(middle - (count - 2) / 2) : (2 - count) / 2;
		if (whole && !(Number.isInteger(width) && Number.isInteger(first * width))) continue;
		const all = limits.map((_, i) => Number(((first + i) * width).toPrecision(12)));
		const sizes = [all[0] - min, width, max - all[count - 2]];
		if (!sizes.every((size) => size > 0)) continue;
		const error = Math.max(...sizes.map((size) => Math.abs(size - equal)));
		if (error < best) [best, found] = [error, all];
	}
	return found;
}

/**
 * The colors of a mark, and the steps for `Chart.ColorLegend`. A number of steps has its limits at
 * round numbers. With whole numbers only, two steps do not share a number: "8 – 19" and "20 – 29".
 */
export function colorSteps(
	domain: readonly [number, number],
	steps: number | readonly number[],
	values: readonly number[]
): { colors: ColorScale; legend: (format: (value: number) => string) => ChartColorStep[] } {
	const whole = values.every((value) => !Number.isFinite(value) || Number.isInteger(value));
	const [min, max] = [Math.min(...domain), Math.max(...domain)];
	const count = typeof steps === 'number' ? Math.floor(steps) : 0;
	const colors = scaleColor(
		domain,
		count > 1 && max > min ? roundLimits(min, max, count, whole) : steps
	);
	const up = domain[0] <= domain[1];
	const last = colors.steps.length - 1;
	return {
		colors,
		legend: (format) =>
			colors.steps.map((ends, step) => {
				let { from, to } = ends;
				if (whole) {
					// The limit is in the step after it.
					const [a, b] = up
						? [Math.ceil(from), step < last ? Math.ceil(to) - 1 : to]
						: [Math.floor(from), step < last ? Math.floor(to) + 1 : to];
					// Limits from the consumer can have no whole number between them.
					if (up ? a <= b : a >= b) [from, to] = [a, b];
				}
				return {
					step,
					from,
					to,
					value: colors((from + to) / 2),
					label: from === to ? format(from) : `${format(from)} – ${format(to)}`
				};
			})
	};
}

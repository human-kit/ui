/** A step of a color scale: the values from `from` to `to`. */
export type ColorStep = { from: number; to: number };

/** A scale that gives a value its place between two ends, and its step. A mark or CSS gives the color. */
export type ColorScale = {
	/** The place of the value in the domain, from 0 to 1. A value out of the domain is at its end. */
	(value: number): number;
	readonly domain: readonly [number, number];
	/** The steps, in the order of the domain. */
	readonly steps: readonly ColorStep[];
	/** The index of the step of the value. A value on the limit of two steps is in the second one. */
	step(value: number): number;
};

/**
 * Makes a color scale. `steps` is the number of equal steps, or the limits between the steps: the
 * limits 10 and 50 make three steps. A domain with its ends in the reverse order reverses the
 * places and the steps.
 */
export function scaleColor(
	domain: readonly [number, number],
	steps: number | readonly number[] = 5
): ColorScale {
	const [d0, d1] = domain;
	const span = d1 - d0;
	const direction = span < 0 ? -1 : 1;
	const count = typeof steps === 'number' ? Math.max(1, Math.floor(steps) || 1) : 0;
	const limits =
		typeof steps === 'number'
			? Array.from({ length: span ? count - 1 : 0 }, (_, i) => d0 + (span * (i + 1)) / count)
			: [...steps].sort((a, b) => (a - b) * direction);
	const ends = [d0, ...limits, d1];
	// An empty domain puts each value in the middle, as a linear scale does.
	const scale = (value: number) => (span ? Math.min(1, Math.max(0, (value - d0) / span)) : 0.5);
	return Object.assign(scale, {
		domain,
		steps: ends.slice(1).map((to, i) => ({ from: ends[i], to })),
		step(value: number) {
			let step = 0;
			while (step < limits.length && (value - limits[step]) * direction >= 0) step++;
			return step;
		}
	});
}

/** The smallest and the largest of the finite values, or 0 and 1 without one. */
export function extent(values: Iterable<number>): [number, number] {
	let [min, max] = [Infinity, -Infinity];
	for (const value of values) {
		if (!Number.isFinite(value)) continue;
		if (value < min) min = value;
		if (value > max) max = value;
	}
	return min > max ? [0, 1] : [min, max];
}

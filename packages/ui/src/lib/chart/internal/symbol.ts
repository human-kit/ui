import { round } from './path.js';

/** The shapes of a dot, in the order that `symbol="auto"` gives them to the series. */
export const SYMBOLS = [
	'circle',
	'square',
	'triangle',
	'diamond',
	'cross',
	'triangle-down'
] as const;

export type ChartSymbol = (typeof SYMBOLS)[number];

const T = Math.sqrt(4 / Math.sqrt(3)); // The side of an equilateral triangle with an area of 1.
const H = (T * Math.sqrt(3)) / 2; // Its height.
const D = Math.SQRT1_2; // Half the diagonal of a square with an area of 1.
const C = Math.sqrt(0.05); // Half the width of an arm of a cross with an area of 1.

const TRIANGLE = [0, (-2 * H) / 3, T / 2, H / 3, -T / 2, H / 3];

/** The corners of each polygon, with an area of 1 and the center at 0,0. */
const POLYGONS: Record<Exclude<ChartSymbol, 'circle'>, number[]> = {
	square: [-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5],
	triangle: TRIANGLE,
	diamond: [0, -D, D, 0, 0, D, -D, 0],
	// prettier-ignore
	cross: [-C, -3 * C, C, -3 * C, C, -C, 3 * C, -C, 3 * C, C, C, C, C, 3 * C, -C, 3 * C, -C, C, -3 * C, C, -3 * C, -C, -C, -C],
	'triangle-down': TRIANGLE.map((value) => -value)
};

/**
 * The `d` attribute of a shape with its center at 0,0. All of the shapes with the same `area`
 * have the same area, thus no series looks larger than the others. The commands after the first
 * `M` are relative: `M${x},${y}m` in place of it puts the center at x,y.
 *
 * A dot that takes its place from a `transform` gets a layer of its own in the browser, and each
 * change of the page then costs time for each dot. Thus the place is in the path.
 */
export function symbolPath(symbol: ChartSymbol, area: number): string {
	if (symbol === 'circle') {
		const r = round(Math.sqrt(area / Math.PI));
		const half = `a${r},${r} 0 1 1 `;
		return `M${r},0${half}${-2 * r},0${half}${2 * r},0z`;
	}
	const corners = POLYGONS[symbol].map((value) => round(value * Math.sqrt(area)));
	// Each corner is relative to the one before it, two numbers back.
	const steps = corners.map((value, i) => round(value - (corners[i - 2] ?? 0)));
	return steps.map((value, i) => `${i % 2 ? ',' : i ? 'l' : 'M'}${value}`).join('') + 'z';
}

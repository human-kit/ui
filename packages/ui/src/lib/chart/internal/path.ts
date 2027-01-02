import { browser } from '../../internal/environment.js';

/**
 * A path, a transform or a position, or nothing on a server while its position is not known. A server makes a
 * scale one time, at its first read. An axis before a mark reads it first, thus the scale does not
 * have the categories of a mark with rows of its own. The browser draws these shapes at hydration.
 */
export function placed<V extends string | number>(
	value: V | undefined,
	transform = ''
): V | undefined {
	return browser || !/NaN/.test(value + transform) ? value : undefined;
}

/** Two decimals are below the precision of a screen, and they keep the markup short. */
export function round(value: number): number {
	return Math.round(value * 100) / 100;
}

type Position = readonly [number, number];

/**
 * The `d` attribute of a polyline through the points. The line breaks before each index in
 * `breaks`, and around a point with a value that is not finite.
 */
export function linePath(
	points: ReadonlyArray<Position>,
	breaks: ReadonlyArray<number> = []
): string {
	return polyline(
		points.length,
		(i) => points[i][0],
		(i) => points[i][1],
		breaks
	);
}

/** The same `d` attribute as `linePath`, for the positions of a layout. */
export function layoutPath(points: Layout, breaks: ReadonlyArray<number> = []): string {
	return polyline(
		points.x.length,
		(i) => points.x[i],
		(i) => points.y[i],
		breaks
	);
}

function polyline(
	n: number,
	xOf: (i: number) => number,
	yOf: (i: number) => number,
	breaks: ReadonlyArray<number>
): string {
	// The parts are joined at the end: a string that grows part by part stays in memory as a tree
	// of its parts, about five times the size of the text of a long line.
	const parts: string[] = [];
	let open = false;
	// The breaks are in order, thus a long line with many of them needs no search for each point.
	let next = 0;
	for (let i = 0; i < n; i++) {
		while (breaks[next] < i) next++;
		const x = xOf(i);
		const y = yOf(i);
		if (!Number.isFinite(x) || !Number.isFinite(y)) {
			open = false;
			continue;
		}
		parts.push(`${open && breaks[next] !== i ? 'L' : 'M'}${round(x)},${round(y)}`);
		open = true;
	}
	return parts.join('');
}

/**
 * The `d` attribute of a filled area between two lines with the same x positions: along `top`,
 * back along `bottom`, and closed. Each part between two `breaks` is a closed area of its own.
 */
export function areaPath(
	top: ReadonlyArray<Position>,
	bottom: ReadonlyArray<Position>,
	breaks: ReadonlyArray<number> = []
): string {
	let d = '';
	[0, ...breaks].forEach((start, part, starts) => {
		const end = starts[part + 1] ?? top.length;
		if (end <= start) return;
		const back = bottom.slice(start, end).reverse();
		d += `${linePath(top.slice(start, end))}L${linePath(back).slice(1)}Z`;
	});
	return d;
}

/** The positions of the points of a series, in pixels. */
export type Layout = { x: Float64Array; y: Float64Array };

/** Lays out `n` points: `at(i)` gives the position of the point `i`. */
export function layout(n: number, at: (i: number) => readonly [number, number]): Layout {
	const out = { x: new Float64Array(n), y: new Float64Array(n) };
	for (let i = 0; i < n; i++) [out.x[i], out.y[i]] = at(i);
	return out;
}

/** The same `d` attribute as `areaPath`, for the positions of two layouts. */
export function layoutAreaPath(
	top: Layout,
	bottom: Layout,
	breaks: ReadonlyArray<number> = []
): string {
	let d = '';
	[0, ...breaks].forEach((start, part, starts) => {
		const end = starts[part + 1] ?? top.x.length;
		if (end <= start) return;
		const n = end - start;
		const along = polyline(
			n,
			(i) => top.x[start + i],
			(i) => top.y[start + i],
			[]
		);
		const back = polyline(
			n,
			(i) => bottom.x[end - 1 - i],
			(i) => bottom.y[end - 1 - i],
			[]
		);
		d += `${along}L${back.slice(1)}Z`;
	});
	return d;
}

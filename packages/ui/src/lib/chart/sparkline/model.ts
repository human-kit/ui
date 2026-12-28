/**
 * The geometry and the numbers of a sparkline. No DOM. The paths, the scale, the channels and the
 * validity of a value are those of the chart.
 */
import { read, type Channel } from '../internal/channel.js';
import { areaPath, linePath, round } from '../internal/path.js';
import { isValue } from '../internal/series.js';
import { scaleLinear } from '../scales/linear.js';
import type { SparklineTrend } from './messages.js';
import type { SparklineShape, SparklineType } from './types.js';

export type Numbers = readonly (number | null)[];
export type Part =
	| 'band'
	| 'area'
	| 'rule'
	| 'line'
	| 'lone'
	| 'bar'
	| 'negative'
	| 'tie'
	| 'first'
	| 'last'
	| 'min'
	| 'max';

/** The number of each point. A point without a finite number is `null`: it is a gap. */
export function numbers<P>(
	values: readonly P[] | null | undefined,
	y: Channel<P, number> | undefined
): (number | null)[] {
	const out = new Array<number | null>(values ? values.length : 0);
	for (let i = 0; i < out.length; i++) {
		const point = values![i]!;
		const value: unknown = y === undefined ? point : point == null ? null : read(y, point, i);
		out[i] = typeof value === 'number' && isValue(value) ? value : null;
	}
	return out;
}

export type Stats = {
	/** The number of points with a value. */
	count: number;
	missing: number;
	/** Indexes of the points, or -1 when no point has a value. */
	first: number;
	last: number;
	min: number;
	max: number;
	trend: SparklineTrend;
	wins: number;
	losses: number;
	ties: number;
};

/** A change below this part of the range of the values is a flat trend. */
const FLAT = 0.05;

export function stats(values: Numbers, base = 0): Stats {
	let count = 0;
	let first = -1;
	let last = -1;
	let min = -1;
	let max = -1;
	let wins = 0;
	let losses = 0;
	// The sums of a least squares line through the points, with the index as x.
	let sx = 0;
	let sy = 0;
	let sxx = 0;
	let sxy = 0;
	for (let i = 0; i < values.length; i++) {
		const v = values[i]!;
		if (v === null) continue;
		count++;
		if (first < 0) first = i;
		last = i;
		if (min < 0 || v < values[min]!) min = i;
		if (max < 0 || v > values[max]!) max = i;
		if (v > base) wins++;
		else if (v < base) losses++;
		sx += i;
		sy += v;
		sxx += i * i;
		sxy += i * v;
	}
	let trend: SparklineTrend = 'flat';
	if (count > 1) {
		const slope = (count * sxy - sx * sy) / (count * sxx - sx * sx);
		const change = slope * (last - first);
		if (Math.abs(change) > (values[max]! - values[min]!) * FLAT) trend = change > 0 ? 'up' : 'down';
	}
	return {
		count,
		missing: values.length - count,
		first,
		last,
		min,
		max,
		trend,
		wins,
		losses,
		ties: count - wins - losses
	};
}

/** The mark of the chart that a type of sparkline is. */
export const markOf = (type: SparklineType) =>
	type === 'line' || type === 'area' ? type : ('bar' as const);

const lined = (shape: SparklineShape) => shape.baseline !== undefined && shape.baseline !== false;

/** The parts of a shape, from the back to the front. The options give them, not the data. */
export function parts(shape: SparklineShape): Part[] {
	const type = shape.type ?? 'line';
	const out: Part[] = [];
	if (shape.band && type !== 'win-loss') out.push('band');
	if (type === 'area') out.push('area');
	if (lined(shape)) out.push('rule');
	if (markOf(type) !== 'bar') out.push('line', 'lone');
	else out.push('bar', 'negative');
	if (type === 'win-loss') out.push('tie');
	if (shape.markers) out.push(...shape.markers);
	return out;
}

/** The value that a `baseline` option gives. */
export const baseValue = (shape: SparklineShape): number =>
	typeof shape.baseline === 'number' ? shape.baseline : 0;

/** The two ends of the value scale, by the rules of the `yScale` of the chart. */
export function domainOf(values: Numbers, s: Stats, shape: SparklineShape): [number, number] {
	const given = shape.yScale?.domain;
	if (given) return [+given[0], +given[1]];
	let lo = s.count ? values[s.min]! : 0;
	let hi = s.count ? values[s.max]! : 0;
	// As the values of rules, the band and the line of the base are always in view.
	if (shape.band) {
		lo = Math.min(lo, ...shape.band);
		hi = Math.max(hi, ...shape.band);
	}
	if (lined(shape)) {
		lo = Math.min(lo, baseValue(shape));
		hi = Math.max(hi, baseValue(shape));
	}
	// Columns and bars that start at another value do not need zero.
	const type = shape.type ?? 'line';
	const zero =
		shape.yScale?.zero ??
		((type === 'column' || type === 'bar') && typeof shape.baseline !== 'number');
	return zero ? [Math.min(lo, 0), Math.max(hi, 0)] : [lo, hi];
}

/** The part of a band that a column uses: the default padding of a band scale is 0.2. */
const BAND = 0.8;

/**
 * The places of a series, in a box of 100 by 100 with the origin at the top left corner.
 * `value(v)` is the place of a value on the value axis, and `at(i)` of a point on the other axis.
 */
export function places(values: Numbers, s: Stats, shape: SparklineShape) {
	const type = shape.type ?? 'line';
	const [a, b] = domainOf(values, s, shape);
	const scale = scaleLinear([a, b], type === 'bar' ? [0, 100] : [100, 0]);
	const lo = Math.min(a, b);
	const hi = Math.max(a, b);
	const value = (v: number) => scale(Math.min(hi, Math.max(lo, v)));
	const n = values.length;
	const index =
		markOf(type) === 'bar'
			? (i: number) => ((i + 0.5) * 100) / n
			: scaleLinear([0, n - 1], [0, 100]);
	return { type, value, at: index, base: baseValue(shape) };
}

export type Places = ReturnType<typeof places>;

/** The end of the point `i`: of its line, its column or its bar. */
export function position(values: Numbers, i: number, p: Places): [number, number] {
	const v = values[i] ?? p.base;
	if (p.type === 'bar') return [p.value(v), p.at(i)];
	if (p.type === 'win-loss') return [p.at(i), v > p.base ? 4 : v < p.base ? 96 : 50];
	return [p.at(i), p.value(v)];
}

const box = (x: number, y: number, width: number, height: number) =>
	`M${x},${y}h${width}v${height}h${-width}Z`;

/** The column or the bar of the point `i`, as `Chart.Bar` draws it. */
function rect(values: Numbers, i: number, p: Places): string {
	const v = values[i];
	if (v === null || v === undefined) return '';
	const band = (100 / values.length) * BAND;
	const start = round(p.at(i) - band / 2);
	const size = round(band);
	if (p.type === 'win-loss') {
		const [top, height] = v > p.base ? [4, 46] : v < p.base ? [50, 46] : [44, 12];
		return box(start, top, size, height);
	}
	const a = p.value(p.base);
	const b = p.value(v);
	let from = Math.min(a, b);
	let length = Math.abs(b - a);
	// A value at the end of a given `domain` still shows: 1 pixel of a box of 20, and of 50 for a bar.
	const least = p.type === 'bar' ? 2 : 5;
	if (v !== p.base && length < least) {
		const down = p.type === 'bar' ? v > p.base : v < p.base;
		from = Math.min(100 - least, Math.max(0, down ? a : a - least));
		length = least;
	}
	from = round(from);
	length = round(length);
	return p.type === 'bar' ? box(from, start, length, size) : box(start, from, size, length);
}

/** The `d` attributes of the line, its single points and the area of a series. A gap breaks them. */
function lines(values: Numbers, p: Places) {
	const top: [number, number][] = [];
	const breaks: number[] = [];
	for (let i = 0; i < values.length; i++) {
		if (values[i] !== null) top.push(position(values, i, p));
		else if (top.length && breaks[breaks.length - 1] !== top.length) breaks.push(top.length);
	}
	if (breaks[breaks.length - 1] === top.length) breaks.pop();
	// A point alone between two gaps has no segment, thus it gets a dot. A segment of no length
	// with round ends is a dot.
	let lone = '';
	for (let k = 0, from = 0; top.length && k <= breaks.length; k++) {
		const to = breaks[k] ?? top.length;
		if (to - from === 1) lone += `M${round(top[from]![0])},${round(top[from]![1])}h0`;
		from = to;
	}
	const area =
		p.type === 'area'
			? areaPath(
					top,
					top.map(([x]): [number, number] => [x, p.value(p.base)]),
					breaks
				)
			: '';
	return { line: linePath(top, breaks), lone, area };
}

/** The `d` attribute of each part. */
export function paths(
	values: Numbers,
	s: Stats,
	shape: SparklineShape
): Partial<Record<Part, string>> {
	const p = places(values, s, shape);
	const out: Partial<Record<Part, string>> = {};

	if (shape.band && p.type !== 'win-loss') {
		const a = round(p.value(Math.min(...shape.band)));
		const b = round(p.value(Math.max(...shape.band)));
		out.band = p.type === 'bar' ? `M${a},0V100H${b}V0Z` : `M0,${a}H100V${b}H0Z`;
	}
	if (lined(shape)) {
		const at = p.type === 'win-loss' ? 50 : round(p.value(p.base));
		out.rule = p.type === 'bar' ? `M${at},0V100` : `M0,${at}H100`;
	}

	if (markOf(p.type) !== 'bar') {
		const { line, lone, area } = lines(values, p);
		out.line = line;
		out.lone = lone;
		if (p.type === 'area') out.area = area;
	} else {
		let bar = '';
		let negative = '';
		let tie = '';
		for (let i = 0; i < values.length; i++) {
			const v = values[i];
			if (v === null || v === undefined) continue;
			const d = rect(values, i, p);
			if (v < p.base) negative += d;
			else if (v === p.base && p.type === 'win-loss') tie += d;
			else bar += d;
		}
		out.bar = bar;
		out.negative = negative;
		if (p.type === 'win-loss') out.tie = tie;
	}

	for (const marker of shape.markers ?? []) {
		const i = s[marker];
		if (i < 0) out[marker] = '';
		else if (markOf(p.type) === 'bar') out[marker] = rect(values, i, p);
		else {
			const [x, y] = position(values, i, p);
			// A segment of no length with round ends is a dot, and the box does not deform it.
			out[marker] = `M${round(x)},${round(y)}h0`;
		}
	}
	return out;
}

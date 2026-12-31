import { exactFormat, numberFormat } from './number.js';
import { inDataOrder, inPlace, isValue } from './series.js';
import type {
	ChartContext,
	ChartMissing,
	ChartPoint,
	ChartSeriesList,
	ChartTable,
	ChartTexts,
	ChartValue
} from '../root/context.js';
import type { FormatOptions } from '../scales/types.js';

/** The format of a number: the options of `Intl.NumberFormat`, or a function that writes the text. */
export type NumberFormat = Intl.NumberFormatOptions | ((value: number) => string);

/** The function that writes a number, for the values that no scale shows. */
export function numberFormatter(
	format: NumberFormat | undefined,
	locale: string | undefined
): (value: number) => string {
	if (typeof format === 'function') return format;
	// Without a format, a small value does not read "0". Without the other values, the rest of a
	// calculation is what a number near 1 leaves.
	if (!format) return exactFormat((max) => numberFormat(locale, 0, max), 3, 3, 1);
	const intl = new Intl.NumberFormat(locale, format as FormatOptions as Intl.NumberFormatOptions);
	return (value) => intl.format(value);
}

/** The accessible name of a point from its texts: the key, the series, each value and the rules. */
export function pointName(ctx: ChartContext, point: ChartPoint, texts: ChartTexts): string {
	return [
		texts.key,
		point.series,
		...texts.values.map((value) => value.join(' ').trim()),
		...(ctx.server?.rules() ?? ctx.rules).map((rule) => rule.note(point)),
		// The values that a different mark adds to this point, for example an interval.
		...ctx.marks.flatMap((mark) => mark.note?.(point) ?? []).map((note) => note.join(' '))
	]
		.filter(Boolean)
		.join(', ');
}

/** A point, or a row of the data without a mark, with its texts. */
export type PointRow = [point: ChartMissing, texts: ChartTexts];

/**
 * The rows of the table of a mark with one row per point. A row of the data that has no mark is
 * there too, after the row before it in the data. Its texts are from `missing`.
 */
export function pointRows<T>(
	series: ChartSeriesList<T>,
	drawn: (si: number, i: number, point: ChartPoint<T>) => ChartTexts,
	missing: (row: ChartMissing) => ChartTexts
): PointRow[] {
	const others = series.missing ?? [];
	const names = new Set([...series.map((s) => s.name), ...others.map((row) => row.series)]);
	return [...names].flatMap((name) => {
		const si = series.findIndex((s) => s.name === name);
		const points = series[si]?.points ?? [];
		const places = new Map(points.map((p, i) => [p.index, i]));
		const rows = inDataOrder<ChartMissing>([
			{ points },
			{ points: others.filter((row) => row.series === name) }
		]);
		return inPlace(rows, (row) => places.get(row.index) ?? NaN).map((row): PointRow => {
			const i = places.get(row.index);
			return [row, i === undefined ? missing(row) : drawn(si, i, points[i])];
		});
	});
}

/**
 * The text of a value on an axis, or an empty text. A category that no point has is not in the
 * scale, thus its name is its text.
 */
export function axisText(ctx: ChartContext, axis: 'x' | 'y', value: unknown): string {
	if (!isValue(value)) return '';
	const at = axis === 'x' ? ctx.toX(value) : ctx.toY(value);
	return (axis === 'x' ? ctx.formatX : ctx.formatY)(isNaN(at) ? (value as string) : at);
}

/** The text of a range. One of its two ends can be empty, and then the other one is there. */
export const rangeText = (from: string, to: string) => (from || to ? `${from} – ${to}`.trim() : '');

/** The table of a mark with one row per point: its key, its series and one column per value. */
export function pointTable(
	rows: PointRow[],
	keyHeader: string,
	seriesHeader: string,
	/** The header of the values without a label. */
	valueHeader = ''
): ChartTable {
	const series = rows.some(([p]) => p.series);
	// Two points can have different values: a column for each label, in the order of appearance.
	const labels = [...new Set(rows.flatMap(([, t]) => t.values.map(([label]) => label)))];
	return {
		head: [
			keyHeader,
			...(series ? [seriesHeader] : []),
			...labels.map((label) => label || valueHeader)
		],
		rows: rows.map(([point, t]) => ({
			point,
			// A header cell must have a text, thus a row without a key starts with an empty cell.
			header: t.key || undefined,
			cells: [
				...(t.key ? [] : ['']),
				...(series ? [point.series] : []),
				...labels.map((label) => t.values.find((value) => value[0] === label)?.[1] ?? '')
			].map((text): [string] => [text])
		}))
	};
}

/** The number of a value, or `NaN`: `null` and an empty text are not zero. */
export function toNumber(value: ChartValue | null | undefined): number {
	return typeof value === 'number' ? value : value instanceof Date ? +value : NaN;
}

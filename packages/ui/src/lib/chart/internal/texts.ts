import type {
	ChartContext,
	ChartPoint,
	ChartTable,
	ChartTexts,
	ChartValue
} from '../root/context.js';
import type { FormatOptions } from '../scales/types.js';
import { exactFormat, numberFormat } from './number.js';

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
		...ctx.rules.map((rule) => rule.note(point)),
		// The values that a different mark adds to this point, for example an interval.
		...ctx.marks.flatMap((mark) => mark.note?.(point) ?? []).map((note) => note.join(' '))
	]
		.filter(Boolean)
		.join(', ');
}

/** A point with its texts. */
export type PointRow = [point: ChartPoint, texts: ChartTexts];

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
			header: t.key,
			cells: [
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

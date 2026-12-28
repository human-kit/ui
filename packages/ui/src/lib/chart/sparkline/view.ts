/** What the component and the cell renderer share: the texts and the attributes of the SVG. */
import { getNumberFormat } from '../../internal/intl-cache.js';
import type { ChartValue } from '../root/context.js';
import type { ValueFormat } from '../types.js';
import { en, es, type SparklineMessages } from './messages.js';
import { baseValue, markOf, type Numbers, type Part, type Stats } from './model.js';
import type { SparklineShape, SparklineType } from './types.js';

export function messagesFor(
	locale: string | undefined,
	own: Partial<SparklineMessages> | undefined
): SparklineMessages {
	const base = /^es\b/i.test(locale ?? '') ? es : en;
	return own ? { ...base, ...own } : base;
}

/** The text of a value, with the same options as `yFormat` of the chart. */
export function valueFormat(
	locale: string | undefined,
	format: ValueFormat | undefined
): (value: number) => string {
	if (typeof format === 'function') return format;
	const intl = getNumberFormat(locale, format as Intl.NumberFormatOptions | undefined);
	return (value) => intl.format(value);
}

/** The text of an x value: a category, a number or a date. */
export function xText(
	locale: string | undefined,
	format: ValueFormat | undefined,
	value: ChartValue
): string {
	if (typeof format === 'function') return format(value);
	if (typeof value === 'string') return value;
	if (typeof value === 'number') return valueFormat(locale, format)(value);
	return Number.isNaN(value.getTime())
		? ''
		: new Intl.DateTimeFormat(locale, format as Intl.DateTimeFormatOptions | undefined).format(
				value
			);
}

/** The accessible text of a series. */
export function describe(
	values: Numbers,
	s: Stats,
	shape: SparklineShape,
	format: (value: number) => string,
	messages: SparklineMessages
): string {
	if (!s.count) return messages.empty;
	const last = values[s.last]!;
	if (shape.type === 'win-loss') {
		const base = baseValue(shape);
		return messages.winLoss({
			wins: s.wins,
			losses: s.losses,
			ties: s.ties,
			last: last > base ? 'win' : last < base ? 'loss' : 'tie',
			missing: s.missing
		});
	}
	return messages.summary({
		first: format(values[s.first]!),
		last: format(last),
		min: format(values[s.min]!),
		max: format(values[s.max]!),
		trend: s.trend,
		missing: s.missing
	});
}

/** The attributes of the SVG element: those of a mark of the chart. */
export function rootAttributes(type: SparklineType) {
	const mark = markOf(type);
	return {
		viewBox: '0 0 100 100',
		preserveAspectRatio: 'none',
		overflow: 'visible' as const,
		'data-sparkline': type,
		'data-mark': mark,
		'data-orientation': mark === 'bar' ? (type === 'bar' ? 'horizontal' : 'vertical') : undefined
	};
}

/**
 * The attributes of a part. As a mark of the chart, a part has the color of the text and a
 * `data-*` attribute for the style sheet of the application.
 */
export type Paint = {
	fill?: string;
	stroke?: string;
	'fill-opacity'?: string;
	'stroke-width'?: number;
	'stroke-linecap'?: 'round';
	'vector-effect'?: 'non-scaling-stroke';
	'data-band'?: '';
	'data-area'?: '';
	'data-rule'?: '';
	'data-line'?: '';
	'data-bar'?: '';
	'data-negative'?: 'true';
	'data-tie'?: '';
	'data-point'?: '';
	'data-lone'?: '';
	'data-marker'?: Part;
};

const STROKE: Paint = {
	fill: 'none',
	stroke: 'currentColor',
	'vector-effect': 'non-scaling-stroke'
};
const FILL: Paint = { fill: 'currentColor' };

/** A segment of no length with round ends: the width of its stroke is the diameter of the dot. */
const dot = (shape: SparklineShape): Paint => ({
	...STROKE,
	'stroke-width': (shape.r ?? 3) * 2,
	'stroke-linecap': 'round',
	'data-point': ''
});

export function paint(shape: SparklineShape, part: Part): Paint {
	const type = shape.type ?? 'line';
	// Marked columns and bars stand out from the others.
	const bar: Paint = {
		...FILL,
		'data-bar': '',
		'fill-opacity': shape.markers?.length ? '0.4' : undefined
	};
	switch (part) {
		case 'band':
			return { ...FILL, 'fill-opacity': '0.12', 'data-band': '' };
		case 'area':
			return { ...FILL, 'data-area': '' };
		case 'rule':
			return { ...STROKE, 'data-rule': '' };
		case 'line':
			return { ...STROKE, 'data-line': '' };
		case 'bar':
			return bar;
		case 'negative':
			return { ...bar, 'data-negative': 'true' };
		case 'tie':
			return { ...FILL, 'fill-opacity': '0.5', 'data-bar': '', 'data-tie': '' };
		case 'lone':
			return { ...dot(shape), 'data-lone': '' };
		default:
			return markOf(type) === 'bar'
				? { ...FILL, 'data-point': '', 'data-marker': part }
				: { ...dot(shape), 'data-marker': part };
	}
}

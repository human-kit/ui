/**
 * The sparkline with no component, for a cell or any element that a list recycles: an update only
 * writes the attributes that change.
 */
import { read, type Channel, type FieldOf } from '../internal/channel.js';
import type { ChartValue } from '../root/context.js';
import { baseValue, numbers, parts, paths, stats, type Numbers, type Stats } from './model.js';
import { refresh, watch, type TooltipInfo } from './tooltip.js';
import type { SparklineOptions, SparklinePoints, SparklineValue } from './types.js';
import { describe, messagesFor, paint, rootAttributes, valueFormat, xText } from './view.js';

/**
 * A function that draws in an element, and gives how to change and remove the drawing. The grid
 * takes it as the `cell` of a column.
 */
export type SparklineRenderer<C> = {
	(element: HTMLElement, context: C): { update: (context: C) => void; destroy: () => void };
	/** The same drawing as HTML, for the page of the server. */
	first: (context: C) => string;
};

/** The options of `sparklineCell`. */
export type SparklineCellOptions = SparklineOptions & {
	/** The name of the series. It goes before the summary, and into `data-series`. */
	name?: string;
	/** The CSS class names of the SVG element. */
	class?: string;
};

/** The fields of `R` that hold a series. */
export type SparklineSeriesField<R> = FieldOf<R, readonly unknown[]>;

/** The point of the series in the field `K`. */
export type SparklinePoint<R, K extends keyof R> =
	NonNullable<R[K]> extends readonly (infer P)[] ? P : never;

/** The options of `sparklineCellFor`. */
export type SparklineCellForOptions<R, P> = Omit<SparklineCellOptions, 'name'> & {
	/** The name of the series. It can come from the row. */
	name?: string | ((row: R) => string);
} & SparklinePoints<P>;

type Loose = Omit<SparklineCellOptions, 'name'> & {
	name?: string | ((row: never) => string);
	y?: Channel<never, number>;
	x?: Channel<never, ChartValue>;
};

const SVG = 'http://www.w3.org/2000/svg';

type Attributes = readonly (readonly [name: string, value: string])[];

/** The attributes with a value. They are the same for all the cells, thus one call is sufficient. */
const listed = (attributes: object): Attributes =>
	Object.entries(attributes).flatMap(([name, value]) =>
		value === undefined ? [] : [[name, String(value)] as const]
	);

function set(element: Element, attributes: Attributes): void {
	for (const [name, value] of attributes) element.setAttribute(name, value);
}

const escaped = (value: string) =>
	value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const tag = (name: string, attributes: Attributes, inner = '') =>
	`<${name}${attributes.map(([key, value]) => ` ${key}="${escaped(value)}"`).join('')}>${inner}</${name}>`;

function renderer<C>(
	options: Loose,
	seriesOf: (context: C) => unknown,
	rowOf: (context: C) => unknown
): SparklineRenderer<C> {
	const type = options.type ?? 'line';
	const layers = parts(options);
	const format = valueFormat(options.locale, options.yFormat);
	const messages = messagesFor(options.locale, options.messages);
	const y = options.y as Channel<unknown, number> | undefined;
	const x = options.x as Channel<unknown, ChartValue> | undefined;
	const root = listed({
		...rootAttributes(type),
		class: options.class,
		width: options.width ?? '100%',
		height: options.height ?? 20,
		role: 'img'
	});
	const looks = layers.map((part) => listed(paint(options, part)));

	const pointsOf = (context: C) => {
		const series = seriesOf(context);
		return series != null && typeof series === 'object' && 'length' in series
			? (series as readonly unknown[])
			: [];
	};
	const nameOf = (context: C) =>
		typeof options.name === 'function' ? options.name(rowOf(context) as never) : options.name;
	const textOf = (name: string | undefined, values: Numbers, s: Stats) => {
		const summary = describe(values, s, options, format, messages);
		return name ? `${name}: ${summary}` : summary;
	};

	const draw = (element: HTMLElement, first: C) => {
		const doc = element.ownerDocument;
		const svg = doc.createElementNS(SVG, 'svg');
		set(svg, root);
		const nodes = looks.map((look) => {
			const path = doc.createElementNS(SVG, 'path');
			set(path, look);
			return svg.appendChild(path);
		});

		let points: readonly unknown[] = [];
		let values: Numbers = [];
		let name: string | undefined;
		let text = '';
		const drawn: string[] = [];

		const info = (): TooltipInfo => ({
			values,
			shape: options,
			name,
			text,
			point: (i) => {
				const value = values[i] === null ? messages.gap : format(values[i]!);
				const point = points[i];
				const at = x === undefined || point == null ? null : read(x, point, i);
				return [at == null ? '' : xText(options.locale, options.xFormat, at), value];
			}
		});

		const update = (context: C) => {
			points = pointsOf(context);
			values = numbers(points, y);
			const s = stats(values, baseValue(options));
			const d = paths(values, s, options);
			for (let k = 0; k < layers.length; k++) {
				const next = d[layers[k]!] ?? '';
				if (next !== drawn[k]) nodes[k]!.setAttribute('d', (drawn[k] = next));
			}
			const named = nameOf(context);
			if (named !== name) {
				name = named;
				if (name) svg.setAttribute('data-series', name);
				else svg.removeAttribute('data-series');
			}
			const next = textOf(name, values, s);
			if (next !== text) svg.setAttribute('aria-label', (text = next));
			refresh(svg);
		};

		update(first);
		element.append(svg);
		const unwatch = options.tooltip === false ? undefined : watch(svg, info);
		return {
			update,
			destroy: () => {
				unwatch?.();
				svg.remove();
			}
		};
	};
	return Object.assign(draw, {
		first: (context: C) => {
			const values = numbers(pointsOf(context), y);
			const s = stats(values, baseValue(options));
			const d = paths(values, s, options);
			const name = nameOf(context);
			const own = listed({
				'data-series': name || undefined,
				'aria-label': textOf(name, values, s)
			});
			const drawing = layers.map((layer, k) => tag('path', [...looks[k]!, ['d', d[layer] ?? '']]));
			return tag('svg', [...root, ...own], drawing.join(''));
		}
	});
}

/**
 * A renderer for a context whose `value` is a series of numbers, for example the `cell` of a column
 * of a grid.
 */
export function sparklineCell(
	options: SparklineCellOptions = {}
): SparklineRenderer<{ value: unknown }> {
	return renderer<{ value: unknown }>(
		options,
		(context) => context.value,
		() => undefined
	);
}

/**
 * The same renderer for the series in a field of a row, numbers or objects. The context has the
 * `row`. `rows` gives only the types: the renderer does not read it.
 */
export function sparklineCellFor<R, K extends SparklineSeriesField<R>>(
	rows: readonly R[] | (() => readonly R[]) | undefined,
	field: K,
	...[options]: [SparklinePoint<R, K>] extends [SparklineValue]
		? [options?: SparklineCellForOptions<R, SparklinePoint<R, K>>]
		: [options: SparklineCellForOptions<R, SparklinePoint<R, K>>]
): SparklineRenderer<{ row: R }> {
	return renderer<{ row: R }>(
		(options ?? {}) as Loose,
		(context) => context.row[field],
		(context) => context.row
	);
}

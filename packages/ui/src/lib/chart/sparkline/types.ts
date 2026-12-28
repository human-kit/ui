import type { SVGAttributes } from 'svelte/elements';
import type { Channel } from '../internal/channel.js';
import type { ChartValue } from '../root/context.js';
import type { ScaleOptions, ValueFormat } from '../types.js';
import type { SparklineMessages } from './messages.js';

/** The shape of a sparkline. `column` has vertical bars and `bar` has horizontal bars. */
export type SparklineType = 'line' | 'area' | 'column' | 'bar' | 'win-loss';

/** A point that a sparkline can mark. */
export type SparklineMarker = 'first' | 'last' | 'min' | 'max';

/** A value of a series. `null`, `undefined` and `NaN` are a gap. */
export type SparklineValue = number | null | undefined;

/** What draws the shape. The component and the cell renderer have these. */
export type SparklineShape = {
	/** The shape. The default is `line`. */
	type?: SparklineType;
	/**
	 * The scale of the values, as `yScale` of `Chart.Root`. Give the same `domain` to all the cells
	 * of a column to compare them: `sparklineDomain` gets it. `zero` extends the scale to include
	 * zero, when there is no `domain`. The default of `zero` is `true` for `column` and `bar`,
	 * unless `baseline` is a number.
	 */
	yScale?: Pick<ScaleOptions, 'domain' | 'zero'>;
	/**
	 * A line at a value, as `Chart.Rule`. `true` is the value zero. The columns, the bars and the
	 * area start at this value, and `win-loss` compares each value with it.
	 */
	baseline?: boolean | number;
	/** The points to mark: the first value, the last value, the smallest and the largest. */
	markers?: readonly SparklineMarker[];
	/** The radius of the dot of a marked point and of a single point, in pixels. The default is 3. */
	r?: number;
	/** A shaded range of values, for example the normal range. */
	band?: readonly [number, number];
};

/** The shape, the size and the texts. */
export type SparklineOptions = SparklineShape & {
	/** The width in pixels. Without it, the sparkline fills its container. */
	width?: number;
	/** The height in pixels. The default is 20. */
	height?: number;
	/** The format of the values, as in `Chart.Root`. */
	yFormat?: ValueFormat;
	/** The format of the x values in the tooltip, as in `Chart.Root`. */
	xFormat?: ValueFormat;
	/**
	 * The locale of the texts and the values. A locale that starts with `es` gives Spanish texts,
	 * and all the others give English texts. The default for the values is the locale of the browser.
	 */
	locale?: string;
	/** Texts that replace the texts of the language. */
	messages?: Partial<SparklineMessages>;
	/** Shows a tooltip on hover and on keyboard focus. The default is `true`. */
	tooltip?: boolean;
};

/** How to read the points: numbers need nothing, and objects need the field of their value. */
export type SparklinePoints<P> = [P] extends [SparklineValue]
	? {
			/** Numbers have no field. */
			y?: undefined;
			/** The name of each point in the tooltip. */
			x?: (value: P, index: number) => ChartValue | null | undefined;
		}
	: {
			/** The value of a point: the name of a numeric field, or a function of the point. */
			y: Channel<P, number>;
			/** The name of a point in the tooltip: a field name, or a function of the point. */
			x?: Channel<P, ChartValue>;
		};

type Own<P> = SparklinePoints<P> &
	SparklineOptions & {
		/** The points of the series: numbers, or objects with a numeric field. */
		values: readonly P[] | null | undefined;
		/** The name of the series. It goes before the summary, and into `data-series`. */
		name?: string;
		/** Lets the sparkline get the keyboard focus. In a grid, the cell has the focus. */
		focusable?: boolean;
		/** The CSS class names of the SVG element. */
		class?: string;
		/** A bindable reference to the SVG element. */
		element?: SVGSVGElement | null;
	};

/** The names that the component uses. Some are also names of SVG attributes, such as `y`. */
type Taken = keyof SparklineOptions | 'values' | 'x' | 'y' | 'name' | 'focusable' | 'class';

export type SparklineProps<P> = Own<P> &
	Omit<SVGAttributes<SVGSVGElement>, Taken | 'children' | 'role'>;

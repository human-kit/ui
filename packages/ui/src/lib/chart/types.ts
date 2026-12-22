import type { Snippet } from 'svelte';
import type { HTMLAttributes, SVGAttributes } from 'svelte/elements';
import type { Channel } from './internal/channel.js';
import type {
	ChartColorStep,
	ChartContext,
	ChartMargin,
	ChartPoint,
	ChartTick,
	ChartTooltipState,
	ChartValue
} from './root/context.js';
import type { ChartSymbol } from './internal/symbol.js';
import type { NumberFormat } from './internal/texts.js';
import type { FormatOptions, Scale, ScaleType } from './scales/types.js';

export type {
	Channel,
	ChartColorStep,
	ChartSymbol,
	ChartContext,
	ChartMargin,
	ChartPoint,
	ChartTick,
	FormatOptions,
	NumberFormat,
	Scale,
	ScaleType,
	ChartTooltipState,
	ChartValue
};

/** The settings of the scale of an axis. */
export type ScaleOptions = {
	/**
	 * The type of scale, for example `scaleLinear` (the default), `scaleTime` or `scaleBand`. Import
	 * the type from its subpath, thus a chart includes only the scales that it uses.
	 */
	type?: ScaleType;
	/** The values at the two ends. Without it, the root uses the smallest and the largest value. */
	domain?: [number | Date, number | Date];
	/** Extends the domain to round values. The default is the same as for `zero`. */
	nice?: boolean;
	/**
	 * Extends the domain to include zero. A bar starts at zero, thus a bar chart needs it. The
	 * default is `true` for the value axis of a chart with categories on the other axis, and for y
	 * when no axis has categories.
	 */
	zero?: boolean;
	/** The space between two bands of a band scale, as a fraction of a step. The default is 0.2. */
	padding?: number;
};

/**
 * The format of the values of a channel: the options of `Intl.NumberFormat` or
 * `Intl.DateTimeFormat`, or a function that writes the text.
 */
export type ValueFormat = FormatOptions | ((value: ChartValue) => string);

export type ChartRootProps<T> = {
	/** A stable id, from which the component makes its internal ids. Give one on a server. */
	id?: string;
	/** The rows. Each mark uses them when it has no `data` of its own. */
	data?: readonly T[];
	/** The x channel: a field name of the row, or a function of the row. */
	x?: Channel<T, ChartValue>;
	/** The y channel: a field name of the row, or a function of the row. */
	y?: Channel<T, ChartValue>;
	/** The channel that divides the rows into series. Without it, the chart has one series. */
	series?: Channel<T, string>;
	/**
	 * The channel that identifies a row in its series across data updates, for example a date or
	 * an id. Then the focus and the selection stay on the same row when the rows move. Without it,
	 * the key is the row index. When two rows of a series have the same key, that series uses the
	 * row index.
	 */
	key?: Channel<T, ChartValue>;
	/** The x scale. */
	xScale?: ScaleOptions;
	/** The y scale. */
	yScale?: ScaleOptions;
	/** The width of the SVG, in pixels. Without it, the chart follows the width of its container. */
	width?: number;
	/** The height of the SVG, in pixels. The default is 300. */
	height?: number;
	/** The space around the plot, in pixels. */
	margin?: Partial<ChartMargin>;
	/**
	 * The point that has the focus, or `null`. You can bind it with `bind:focused`. The component
	 * writes it; it does not read it.
	 */
	focused?: ChartPoint<T> | null;
	/**
	 * The selected point, or `null`. You can bind it with `bind:selected`. `Enter`, `Space` or a
	 * click selects a point, and a second time clears the selection. The selected point has
	 * `aria-current="true"` and `data-selected`, and so has its cell in `Chart.DataTable`. The
	 * selection follows the key and the series of the point.
	 */
	selected?: ChartPoint<T> | null;
	/** The component calls it when the user activates a point with `Enter`, `Space` or a click. */
	onSelect?: (point: ChartPoint<T>) => void;
	/** The locale of the values in the names and the ticks. The default is the locale of the page. */
	locale?: string;
	/**
	 * The format of the x values in the accessible names and the ticks. Without it, a time scale
	 * shows dates as precise as the data.
	 */
	xFormat?: ValueFormat;
	/** The format of the y values in the accessible names and the ticks. */
	yFormat?: ValueFormat;
	/**
	 * The name of the x channel for a user, for example "Weight (lb)". The name of a point puts it
	 * before the x value. An x axis without a `label` shows it, and the data table uses it as a
	 * column header. Give it when the x values are measures and not positions, as on a scatter plot.
	 */
	xLabel?: string;
	/** The name of the y channel for a user, for example "Fuel economy (mpg)". See `xLabel`. */
	yLabel?: string;
	/** The accessible name of the chart, for when there is no `Chart.Title`. */
	'aria-label'?: string;
	/** The id of the element that gives the chart its name. */
	'aria-labelledby'?: string;
	/** The id of the element that describes the chart, for example a summary of the trend. */
	'aria-describedby'?: string;
	/** The content: the title, the plot and the other parts. */
	children?: Snippet;
	/** The CSS class names of the root element. */
	class?: string;
	/** A bindable reference to the root element. */
	element?: HTMLElement | null;
	/** A bindable reference to the context, for a composition of your own. */
	context?: ChartContext;
} & Omit<
	HTMLAttributes<HTMLElement>,
	'class' | 'children' | 'id' | 'aria-label' | 'aria-labelledby' | 'aria-describedby'
>;

export type ChartTitleProps = Omit<HTMLAttributes<HTMLElement>, 'class'> & {
	/** The CSS class names of the title. */
	class?: string;
};

export type ChartPlotProps = Omit<SVGAttributes<SVGSVGElement>, 'class' | 'role'> & {
	/** The marks and the guides. */
	children?: Snippet;
	/** The CSS class names of the SVG element. */
	class?: string;
	/** A bindable reference to the SVG element. */
	element?: SVGSVGElement | null;
};

/**
 * The data and the channels of a mark. A mark uses the data and the channels of the root, or it
 * has its own `data`. Only a mark with its own `data` can have its own channels: a child cannot
 * get the row type of the root, thus the types can check a field name only against the data of
 * the same component.
 */
export type ChartMarkData<T> =
	| {
			/** The rows of this mark. Without it, the mark uses the data of the root. */
			data: readonly T[];
			/** The x channel of this mark. It needs `data`. Without it, the mark uses the channel of the root. */
			x?: Channel<T, ChartValue>;
			/** The y channel of this mark. It needs `data`. Without it, the mark uses the channel of the root. */
			y?: Channel<T, ChartValue>;
			/** The series channel of this mark. It needs `data`. Without it, the mark uses the channel of the root. */
			series?: Channel<T, string>;
			/** The key channel of this mark. It needs `data`. Without it, the mark uses the channel of the root. */
			key?: Channel<T, ChartValue>;
	  }
	| { data?: undefined; x?: undefined; y?: undefined; series?: undefined; key?: undefined };

/**
 * The data of a mark with a channel that the root does not have, for example the value of a cell.
 * The types check the field name of that channel against the data of the same component, thus the
 * mark needs the rows.
 */
export type ChartOwnData<T> = {
	/** The rows of this mark. Give the rows of the root again to use the same data. */
	data: readonly T[];
	/** The x channel of this mark. Without it, the mark uses the channel of the root. */
	x?: Channel<T, ChartValue>;
	/** The y channel of this mark. Without it, the mark uses the channel of the root. */
	y?: Channel<T, ChartValue>;
	/** The key channel of this mark. Without it, the mark uses the channel of the root. */
	key?: Channel<T, ChartValue>;
};

export type ChartCellProps<T> = ChartOwnData<T> & {
	/** The channel of the value of a cell. A row without a finite value has no cell. */
	value: Channel<T, number>;
	/** The name of the value for a user, for example "Visits". The name of a cell puts it before the value. */
	valueLabel?: string;
	/** The format of the value: the options of `Intl.NumberFormat`, or a function that writes the text. */
	valueFormat?: NumberFormat;
	/**
	 * The values at the two ends of the color scale. Without it, the mark uses the smallest and the
	 * largest value. Give `[-10, 10]` for a scale with zero in its middle.
	 */
	domain?: [number, number];
	/**
	 * The number of equal steps of the color scale, or the limits between the steps. The default is
	 * 5. Each cell shows its step in `data-step`, and its place in the domain in `--value`.
	 */
	steps?: number | readonly number[];
	/**
	 * The text that names a cell in place of its x and y values, for example the date of a cell in a
	 * calendar.
	 */
	label?: (datum: T) => string;
	/**
	 * Shows the value in each cell. `true` writes the value in its format; a function writes the
	 * text. When the longest text does not fit in a cell, no label shows. The labels are hidden from
	 * assistive technology: the name of each cell already has the value. The default is `false`.
	 */
	labels?: boolean | ((point: ChartPoint<T>, value: number) => string);
	/** The radius of the corners of a cell, in pixels. The default is 0. */
	radius?: number;
	/** The CSS class names of the group of the mark. */
	class?: string;
};

export type ChartIntervalProps<T> = Omit<ChartOwnData<T>, 'key'> & {
	/** The series channel of this mark. Without it, the mark uses the channel of the root. */
	series?: Channel<T, string>;
	/** The channel of the start of the interval. A row without its two ends has no interval. */
	low: Channel<T, number | Date>;
	/** The channel of the end of the interval. */
	high: Channel<T, number | Date>;
	/**
	 * The name of the interval for a user, for example "95% CI". The names of the points, the tooltip
	 * and the data table give it with the two values.
	 */
	label: string;
	/**
	 * The name of the series whose points get the interval, when there is no series channel. Without
	 * it, the interval belongs to the points of all of the series.
	 */
	name?: string;
	/**
	 * The shape: `bar` draws an error bar at each point, and `area` fills the space between the two
	 * ends, for example a confidence band. The default is `bar`.
	 */
	shape?: 'bar' | 'area';
	/** The width of the lines at the two ends of an error bar, in pixels. The default is 8. */
	cap?: number;
	/** The CSS class names of the group of the mark. */
	class?: string;
};

export type ChartSpanProps<T> = ChartOwnData<T> & {
	/** The series channel of this mark. Without it, the mark uses the channel of the root. */
	series?: Channel<T, string>;
	/** The name of the series of this mark, when it has no series channel. */
	name?: string;
	/** The channel of the start of the span: a number, or a date on a time scale. */
	start: Channel<T, number | Date>;
	/** The channel of the end of the span. A row without its two ends has no span. */
	end: Channel<T, number | Date>;
	/**
	 * The name of the value for a user, for example "Range". The name of a span puts it before the
	 * two values, and the data table uses it as a column header.
	 */
	valueLabel?: string;
	/**
	 * The text of the value of a span in the names, the tooltip and the data table. Without it, the
	 * text has the two ends, for example "10 – 25".
	 */
	label?: (datum: T) => string;
	/**
	 * The channel of the type of a span, for its color. The span has it in `data-category`. It is not
	 * in the name of the span and not in the legend, thus the `label` must also tell it.
	 */
	category?: Channel<T, string>;
	/** The width of a span, as a fraction of its band. The default is 1. */
	size?: number;
	/** The radius of the corners of a span, in pixels. The default is 0. */
	radius?: number;
	/**
	 * Draws a line from the end of each span to the next span, for a waterfall chart. The default is
	 * `false`.
	 */
	connectors?: boolean;
	/** The CSS class names of the group of the mark. */
	class?: string;
};

/** The names of the four values of a candle, for a user. */
export type ChartCandlestickLabels = {
	/** The name of the first value of the period. The default is "Open". */
	open?: string;
	/** The name of the highest value. The default is "High". */
	high?: string;
	/** The name of the lowest value. The default is "Low". */
	low?: string;
	/** The name of the last value of the period. The default is "Close". */
	close?: string;
};

export type ChartCandlestickProps<T> = ChartOwnData<T> & {
	/** The series channel of this mark. Without it, the mark uses the channel of the root. */
	series?: Channel<T, string>;
	/** The name of the series of this mark, when it has no series channel. */
	name?: string;
	/** The channel of the first value of the period. The y channel gives the last value. */
	open: Channel<T, number>;
	/** The channel of the highest value of the period. */
	high: Channel<T, number>;
	/** The channel of the lowest value of the period. */
	low: Channel<T, number>;
	/**
	 * The shape: `candle` draws a body between the first and the last value, and `ohlc` draws one
	 * line with a tick for each of the two. The default is `candle`.
	 */
	shape?: 'candle' | 'ohlc';
	/** The width of a candle, as a fraction of the space of one period. The default is 0.7. */
	size?: number;
	/** The names of the four values, for a different language. */
	valueLabels?: ChartCandlestickLabels;
	/** The CSS class names of the group of the mark. */
	class?: string;
};

/** The five numbers of a box plot, as `boxes` makes them or as a server gives them. */
export type ChartBoxSummary = {
	/** The end of the low whisker. */
	low: number;
	/** The first quartile: the low end of the box. */
	q1: number;
	/** The line in the box. */
	median: number;
	/** The third quartile: the high end of the box. */
	q3: number;
	/** The end of the high whisker. */
	high: number;
	/** The values out of the whiskers. Each one is a circle. */
	outliers?: readonly number[];
};

/** The names of the values of a box, for a user. */
export type ChartBoxLabels = {
	/** The name of the middle value. The default is "Median". */
	median?: string;
	/** The name of the two ends of the box. The default is "Quartiles". */
	quartiles?: string;
	/** The name of the two ends of the whiskers. The default is "Range". */
	range?: string;
	/** The name of the values out of the whiskers. The default is "Outliers". */
	outliers?: string;
};

export type ChartBoxProps<T extends ChartBoxSummary> = {
	/** The boxes, one row for each. `boxes` makes them from the rows of the data. */
	data: readonly T[];
	/** The x channel of this mark. Without it, the mark uses the channel of the root. */
	x?: Channel<T, ChartValue>;
	/** The y channel of this mark, for horizontal boxes. */
	y?: Channel<T, ChartValue>;
	/** The key channel of this mark. Without it, the mark uses the channel of the root. */
	key?: Channel<T, ChartValue>;
	/** The series channel. The boxes of the series in one category are side by side. */
	series?: Channel<T, string>;
	/** The name of the series of this mark, when it has no series channel. */
	name?: string;
	/** The width of the boxes, as a fraction of a band. The default is 0.6. */
	size?: number;
	/** The radius of the circle of an outlier, in pixels. The default is 3. */
	r?: number;
	/** The names of the values, for a different language. */
	valueLabels?: ChartBoxLabels;
	/** The CSS class names of the group of the mark. */
	class?: string;
};

/** The names of the values of a violin, for a user. */
export type ChartViolinLabels = {
	/** The name of the middle value. The default is "Median". */
	median?: string;
	/** The name of the two quartiles. The default is "Quartiles". */
	quartiles?: string;
	/** The name of the lowest and the highest value. The default is "Range". */
	range?: string;
	/** The name of the number of values. The default is "Values". */
	count?: string;
};

export type ChartViolinProps<T> = (
	| {
			/** The rows of this mark, one for each value. Without it, the mark uses the data of the root. */
			data: readonly T[];
			/** The x channel of this mark. It needs `data`. Without it, the mark uses the channel of the root. */
			x?: Channel<T, ChartValue>;
			/** The y channel of this mark. It needs `data`. Without it, the mark uses the channel of the root. */
			y?: Channel<T, ChartValue>;
	  }
	| { data?: undefined; x?: undefined; y?: undefined }
) & {
	/** The largest width of a violin, as a fraction of a band. The default is 0.8. */
	size?: number;
	/**
	 * How smooth the curve is, in the unit of the values. Without it, each category gets one from its
	 * number of values and their spread.
	 */
	bandwidth?: number;
	/** The names of the values, for a different language. */
	valueLabels?: ChartViolinLabels;
	/** The CSS class names of the group of the mark. */
	class?: string;
};

/** The channels and the texts of the marks of a hierarchy. */
export type ChartTreeProps<T> = {
	/** The rows, one for each node. Their order is not important. */
	data: readonly T[];
	/** The key channel. The `parent` of a row is the key of a different row. */
	key: Channel<T, ChartValue>;
	/**
	 * The channel of the key of the parent. A row whose parent is empty or not in the data is on the
	 * top level.
	 */
	parent: Channel<T, ChartValue>;
	/**
	 * The channel of the value of a node without children. The value of a parent is the sum of its
	 * children, and its own value is not used.
	 */
	value: Channel<T, number>;
	/** The channel of the name of a node, for a user. Without it, the name is the key. */
	label?: Channel<T, string>;
	/** The name of the value for a user, for example "Sales". */
	valueLabel?: string;
	/** The format of the value: the options of `Intl.NumberFormat`, or a function. */
	valueFormat?: NumberFormat;
	/**
	 * The text on the nodes: `true` shows their names, and a function writes the text of each node.
	 * A label shows only when it fits. The default is `true`.
	 */
	labels?: boolean | ((point: ChartPoint<T>) => string);
	/** The CSS class names of the group of the mark. */
	class?: string;
};

export type ChartTreemapProps<T> = ChartTreeProps<T> & {
	/** The space between two tiles, in pixels. The default is 2. */
	padding?: number;
	/** The height of the space for the name of a parent, above its children. The default is 20. */
	header?: number;
	/** The radius of the corners of a tile, in pixels. The default is 0. */
	radius?: number;
};

export type ChartSunburstProps<T> = ChartTreeProps<T> & {
	/** The radius of the hole, as a fraction of the radius of the chart. The default is 0.2. */
	inner?: number;
};

export type ChartRadarProps<T> = ChartMarkData<T> & {
	/**
	 * The name of the series of this mark, when it has no series channel. The names of the points
	 * and the data table show it.
	 */
	name?: string;
	/** The radius of a point, in pixels. The default is 3. */
	r?: number;
	/** Draws a line for each category and a ring for each of some round values of y. The default is `true`. */
	grid?: boolean;
	/** Draws the names of the categories around the chart. The default is `true`. */
	labels?: boolean;
	/** The CSS class names of the group of the mark. */
	class?: string;
};

export type ChartRadialBarProps<T> = ChartMarkData<T> & {
	/**
	 * The name of the series of this mark, when it has no series channel. The names of the points
	 * and the data table show it. The mark draws only the first series.
	 */
	name?: string;
	/** The radius of the hole, as a fraction of the radius of the chart. The default is 0.4. */
	inner?: number;
	/** The angle of the start of the domain, in degrees from the top, clockwise. The default is 0. */
	start?: number;
	/** The angle of the end of the domain, in degrees. The default is 270. */
	end?: number;
	/** The space between two bars, as a fraction of a bar and its space. The default is 0.2. */
	padding?: number;
	/** Draws the name of each category before the start of its bar. The default is `true`. */
	labels?: boolean;
	/** The CSS class names of the group of the mark. */
	class?: string;
};

export type ChartFunnelProps<T> = ChartMarkData<T> & {
	/**
	 * The name of the series of this mark, when it has no series channel. The names of the points
	 * and the data table show it. The mark draws only the first series.
	 */
	name?: string;
	/**
	 * The shape of a stage: `taper` goes to the width of the next stage, and `bar` keeps one width.
	 * The default is `taper`.
	 */
	shape?: 'taper' | 'bar';
	/** The space between two stages, in pixels. The default is 2. */
	padding?: number;
	/**
	 * The text in the middle of each stage. `true` writes the category and the value, and a function
	 * writes the text of each point. The default is `true`.
	 */
	labels?: boolean | ((point: ChartPoint<T>) => string);
	/** The CSS class names of the group of the mark. */
	class?: string;
};

export type ChartBubbleProps<T> = ChartOwnData<T> & {
	/** The series channel of this mark. Without it, the mark uses the channel of the root. */
	series?: Channel<T, string>;
	/** The name of the series of this mark, when it has no series channel. */
	name?: string;
	/** The channel of the size: the area of a bubble is in proportion to it. */
	size: Channel<T, number>;
	/** The radius of the largest bubble, in pixels. The default is 24. */
	r?: number;
	/** The name of a bubble, for a user. Without it, the x and the y value identify the bubble. */
	label?: (datum: T) => string;
	/** The name of the size for a user, for example "Population". */
	sizeLabel?: string;
	/** The format of the size: the options of `Intl.NumberFormat`, or a function. */
	sizeFormat?: NumberFormat;
	/** The CSS class names of the group of the mark. */
	class?: string;
};

/** A node of a flow, as the `labels` function of `Chart.Sankey` receives it. */
export type ChartFlowNode = {
	/** The name of the node: the value of the `source` or the `target` channel. */
	name: string;
	/** The larger one of the amount that comes in and the amount that goes out. */
	value: number;
};

export type ChartSankeyProps<T> = {
	/** The rows, one for each link between two nodes. The nodes come from the links. */
	data: readonly T[];
	/** The channel of the name of the node at the start of a link. */
	source: Channel<T, string>;
	/** The channel of the name of the node at the end of a link. */
	target: Channel<T, string>;
	/** The channel of the amount of a link. A row without an amount above zero has no link. */
	value: Channel<T, number>;
	/** The key channel of the links. Without it, the key is the index of the row. */
	key?: Channel<T, ChartValue>;
	/** The name of the amount for a user, for example "Energy". */
	valueLabel?: string;
	/** The format of the amount: the options of `Intl.NumberFormat`, or a function. */
	valueFormat?: NumberFormat;
	/** The width of a node, in pixels. The default is 12. */
	nodeWidth?: number;
	/** The space between two nodes of a column, in pixels. The default is 12. */
	padding?: number;
	/**
	 * The text next to each node. `true` writes the name, and a function writes the text of each
	 * node. The default is `true`.
	 */
	labels?: boolean | ((node: ChartFlowNode) => string);
	/** The CSS class names of the group of the mark. */
	class?: string;
};

/** A node of a circle, as the `labels` function of `Chart.Chord` receives it. */
export type ChartChordNode = {
	/** The name of the node: the value of the `source` or the `target` channel. */
	name: string;
	/** The amount that goes out of the node. */
	out: number;
	/** The amount that comes in. */
	in: number;
};

export type ChartChordProps<T> = {
	/** The rows, one for each link between two nodes. The nodes come from the links. */
	data: readonly T[];
	/** The channel of the name of the node at the start of a link. */
	source: Channel<T, string>;
	/** The channel of the name of the node at the end of a link. */
	target: Channel<T, string>;
	/** The channel of the amount of a link. A row without an amount above zero has no link. */
	value: Channel<T, number>;
	/** The key channel of the links. Without it, the key is the index of the row. */
	key?: Channel<T, ChartValue>;
	/** The name of the amount for a user, for example "Energy". */
	valueLabel?: string;
	/** The format of the amount: the options of `Intl.NumberFormat`, or a function. */
	valueFormat?: NumberFormat;
	/**
	 * The names of the two amounts of a node for a user. The default is `Out` and `In`. Set it for a
	 * different language.
	 */
	valueLabels?: { out: string; in: string };
	/** The thickness of the ring of the nodes, in pixels. The default is 12. */
	nodeWidth?: number;
	/** The space between two nodes on the ring, in pixels. The default is 6. */
	padding?: number;
	/**
	 * The text next to each node. `true` writes the name, and a function writes the text of each
	 * node. The default is `true`.
	 */
	labels?: boolean | ((node: ChartChordNode) => string);
	/** The CSS class names of the group of the mark. */
	class?: string;
};

export type ChartColorLegendProps = Omit<HTMLAttributes<HTMLUListElement>, 'class' | 'children'> & {
	/**
	 * The content of an item. It receives the step. Without it, an item shows a `data-swatch`
	 * element and the values of the step.
	 */
	children?: Snippet<[ChartColorStep]>;
	/** The CSS class names of the list. */
	class?: string;
};

export type ChartLineProps<T> = ChartMarkData<T> & {
	/**
	 * The name of the series of this mark, when it has no series channel. The legend, the names of
	 * the points and the data table show it. Give a name to each mark when two marks show two
	 * fields, for example the revenue and the cost.
	 */
	name?: string;
	/** The radius of the point of each row, in pixels. The default is 3. */
	r?: number;
	/** The CSS class names of the group of the mark. */
	class?: string;
};

export type ChartDotProps<T> = ChartMarkData<T> & {
	/**
	 * The name of the series of this mark, when it has no series channel. The legend, the names of
	 * the points and the data table show it.
	 */
	name?: string;
	/**
	 * The radius of a circle, in pixels. The other shapes have the same area as that circle. The
	 * default is 4.
	 */
	r?: number;
	/**
	 * The shape of the dots. `auto` gives each series the next shape of `circle`, `square`,
	 * `triangle`, `diamond`, `cross` and `triangle-down`, thus color does not identify a series
	 * alone. A shape name gives all of the series that shape. The default is `auto`.
	 */
	symbol?: 'auto' | ChartSymbol;
	/** The CSS class names of the group of the mark. */
	class?: string;
};

export type ChartArcProps<T> = ChartMarkData<T> & {
	/**
	 * The name of the series of this mark, when it has no series channel. The names of the slices
	 * and the data table show it. The mark draws only the first series.
	 */
	name?: string;
	/**
	 * The radius of the hole, as a fraction of the radius of the circle. The default is 0: a pie
	 * chart. A value of 0.6 makes a donut chart.
	 */
	inner?: number;
	/**
	 * Shows a text in the middle of each slice. `true` writes the value in the format of the y
	 * channel; a function writes the text of each point. A text that is wider than its slice does
	 * not show. The labels are hidden from assistive technology: the name of each slice already
	 * has the value. The default is `false`.
	 */
	labels?: boolean | ((point: ChartPoint<T>) => string);
	/** The CSS class names of the group of the mark. */
	class?: string;
};

export type ChartAxisProps = {
	/** The side of the plot. The default is `bottom`. `top` and `bottom` show the x scale. */
	position?: 'top' | 'right' | 'bottom' | 'left';
	/** The text of the axis, for example the name and the unit of the values. */
	label?: string;
	/** The length of a tick line, in pixels. The default is 6. */
	tickSize?: number;
	/** The distance between a tick line and its label, in pixels. The default is 3. */
	tickPadding?: number;
	/** The CSS class names of the group of the axis. */
	class?: string;
};

export type ChartGridProps = {
	/** The axis whose ticks give the lines. The default is `y`: horizontal lines. */
	axis?: 'x' | 'y';
	/** The CSS class names of the group of the grid. */
	class?: string;
};

export type ChartRuleProps = {
	/**
	 * The value of the rule: a number, a date, or a category of a band scale. A number or a date
	 * goes into the domain of its axis. A value with no place on the scale makes no line.
	 */
	value: ChartValue;
	/**
	 * The axis of the value. The default is `y`: a horizontal line. `x` makes a vertical line.
	 */
	axis?: 'x' | 'y';
	/**
	 * The text of the rule, for example "Target". The plot shows it at the end of the line. The
	 * description of the plot and the data table give it with the value.
	 */
	label: string;
	/**
	 * A function of a point and the value of the rule. Its text goes at the end of the name of the
	 * point, for example "above target". An empty text adds nothing.
	 */
	compare?: (point: ChartPoint, value: ChartValue) => string;
	/** The CSS class names of the group of the rule. */
	class?: string;
};

export type ChartBarProps<T> = ChartMarkData<T> & {
	/**
	 * The name of the series of this mark, when it has no series channel. The legend, the names of
	 * the points and the data table show it. Give a name to each mark when two marks show two
	 * fields, for example the revenue and the cost.
	 */
	name?: string;
	/** The CSS class names of the group of the mark. */
	class?: string;
	/**
	 * How the bars of two series share a category. `grouped` puts them side by side, and
	 * `stacked` puts them one on the other. The default is `grouped`.
	 */
	layout?: 'grouped' | 'stacked';
	/** The space between the bars of a group, as a fraction of a bar. The default is 0.1. */
	groupPadding?: number;
	/**
	 * The radius of the corners at the end of each bar, in pixels. The corners at zero stay
	 * square. The default is 0. A stacked layout ignores it.
	 */
	radius?: number;
	/**
	 * Shows the value of each bar after its end. `true` writes the value in the format of the
	 * value axis; a function writes the text of each point. The chart makes space for the labels.
	 * The labels are hidden from assistive technology: the name of each bar already has the
	 * value. The default is `false`. A stacked layout ignores it.
	 */
	labels?: boolean | ((point: ChartPoint<T>) => string);
};

export type ChartAreaProps<T> = ChartMarkData<T> & {
	/**
	 * The name of the series of this mark, when it has no series channel. The legend, the names of
	 * the points and the data table show it. Give a name to each mark when two marks show two
	 * fields, for example the revenue and the cost.
	 */
	name?: string;
	/** The CSS class names of the group of the mark. */
	class?: string;
	/** Puts the series one on the other. The default is `false`: each area starts at zero. */
	stacked?: boolean;
	/** The radius of the point of each row, in pixels. The default is 0: the points are hidden. */
	r?: number;
	/** The radius of the point that has the focus, in pixels. The default is 4. */
	focusRadius?: number;
};

export type ChartLegendProps = Omit<HTMLAttributes<HTMLUListElement>, 'class' | 'children'> & {
	/**
	 * The content of an item. It receives the name and the index of the series, and the shape of its
	 * dots when a dot mark shows the series. Without it, an item shows a `data-swatch` element and
	 * the name. For a series with a shape, the swatch holds an SVG of the shape.
	 */
	children?: Snippet<[{ name: string; index: number; symbol: ChartSymbol | undefined }]>;
	/** The CSS class names of the list. */
	class?: string;
};

export type ChartDataTableProps = Omit<HTMLAttributes<HTMLTableElement>, 'class' | 'children'> & {
	/**
	 * `visible` shows the table. `screen-reader` keeps it only in the accessibility tree. The
	 * default is `screen-reader`.
	 */
	visibility?: 'visible' | 'screen-reader';
	/** The caption of the table. Without it, the `Chart.Title` names the table. */
	caption?: string;
	/**
	 * The header of the first column. It is the column of the categories or of the x values. In a
	 * table with a row per point, it is the column of the series. The default is the label or the
	 * name of the field.
	 */
	rowHeader?: string;
	/** The CSS class names of the table. */
	class?: string;
};

export type ChartTooltipProps = Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> & {
	/**
	 * The content. It receives the point, and the x and y values as text. Without it, the tooltip
	 * shows the x value, the series and the y value.
	 */
	children?: Snippet<[ChartTooltipState]>;
	/** The distance between the point and the tooltip, in pixels. The default is 8. */
	offset?: number;
	/**
	 * Moves the tooltip along with the pointer, at the height of the point under it. For a large
	 * mark, as a long bar, whose anchor can be far from the pointer. The point that has the
	 * keyboard focus keeps its tooltip at the point. The default is `false`.
	 */
	follow?: boolean;
	/**
	 * The CSS class names of the tooltip. It has `data-entering` while it opens and `data-exiting`
	 * while it closes, for CSS animations: it closes after the animations end.
	 */
	class?: string;
};

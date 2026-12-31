import { getContext, setContext } from 'svelte';
import type { Channel } from '../internal/channel.js';
import type { ChartSymbol } from '../internal/symbol.js';
import type { Scale } from '../scales/types.js';

/** A value of a channel: a number, a date, or a category of a band scale. */
export type ChartValue = number | Date | string;

/** One point of the chart, as the focus state and `onSelect` give it. */
export type ChartPoint<T = unknown> = {
	/** The row of the data. */
	datum: T;
	/** The index of the row in the data of its mark. */
	index: number;
	/**
	 * The value that identifies the point in its series across updates, from the `key` channel. A
	 * date is its time.
	 */
	key: string | number;
	/** The name of the series. It is empty when the chart has one series. */
	series: string;
	/** The value of the x channel. */
	x: ChartValue;
	/** The value of the y channel. */
	y: ChartValue;
};

/** The values that a mark adds to the domains of the scales. */
export type ChartExtent = { x?: ChartValue[]; y?: ChartValue[] };

/** One series in a tooltip with `mode="x"`. */
export type ChartTooltipPoint<T = unknown> = {
	point: ChartPoint<T>;
	/** The value as text. */
	text: string;
	/** Whether the point has the keyboard focus. */
	active: boolean;
	/** The label and the text of each note on the point, for example the interval of an error bar. */
	notes: [label: string, text: string][];
};

/** The state of the tooltip. */
export type ChartTooltipState<T = unknown> = {
	point: ChartPoint<T>;
	/** The position of the point in the plot, in pixels. */
	x: number;
	y: number;
	/** The x value as text. */
	xText: string;
	/** The y value as text. */
	yText: string;
	/**
	 * Whether the categories of the mark are on the y axis, as in a horizontal bar chart. Then
	 * `yText` names the category and `xText` is the value.
	 */
	horizontal: boolean;
	/** The label and the text of each value of the point. The label is the series, or a field. */
	values: [label: string, text: string][];
	/**
	 * With `mode="x"`, the points of all of the series at the x value, in the order of the legend.
	 * `point` is the one nearest to the pointer. In the other mode, it has only `point`.
	 */
	points: ChartTooltipPoint<T>[];
};

/**
 * The texts of a point, for a mark whose points hold other values than an x and a y value, as a
 * cell of a heatmap does.
 */
export type ChartTexts = {
	/** The text that names the point, for example its category. */
	key: string;
	/** The label and the text of each value. The label can be empty. */
	values: [label: string, text: string][];
};

/** A cell of the data table: its text, and the point that it shows. */
export type ChartTableCell = [text: string | undefined, point?: ChartMissing];

/** The content of the data table. */
export type ChartTable = {
	/** The headers of the columns. */
	head: string[];
	/** The rows. A row of one point has the `point`, and then the row holds the selection. */
	rows: { header?: string; cells: ChartTableCell[]; point?: ChartMissing }[];
};

/** The points of one series of a mark. */
export type ChartSeries<T = unknown> = {
	name: string;
	points: ChartPoint<T>[];
	/** The indexes in `points` that come after a row without a valid value: a line breaks there. */
	breaks: number[];
};

/** The position of a point in the plot, in pixels, and its texts when the mark writes them. */
export type ChartAnchor = [x: number, y: number, texts?: ChartTexts];

/**
 * A row without a valid x or y value. It has no point: only the data table shows it. `x` and `y`
 * are the values as the row has them.
 */
export type ChartMissing = {
	datum: unknown;
	index: number;
	series: string;
	x: unknown;
	y: unknown;
};

/** The series of a mark, with the rows that have no point. */
export type ChartSeriesList<T = unknown> = ChartSeries<T>[] & { missing?: ChartMissing[] };

/** A mark, as it registers with the root. */
export type ChartMark = {
	/** The series of the mark. */
	read: () => ChartSeriesList;
	/**
	 * The values that the domains must include in addition to the data of the root: the data of a
	 * mark with data or channels of its own, or the tops of a stack.
	 */
	extent?: () => ChartExtent;
	/**
	 * The position in pixels where the tooltip of a point points. A mark whose points hold other
	 * values than an x and a y value also gives their texts, and the tooltip shows them.
	 */
	anchor: (series: number, index: number) => ChartAnchor;
	/**
	 * The squared distance in pixels from a position on the plot to the shape of a point, for a
	 * mark with points that have an area. Without it, the distance goes to the anchor.
	 */
	distance?: (series: number, index: number, x: number, y: number) => number;
	/**
	 * Whether the categories of the mark are on the y axis. Then the vertical arrows move in a
	 * series, and a name and a table row start with the y value.
	 */
	horizontal?: () => boolean;
	/**
	 * Whether the mark shows each point on its own, as the dot mark does. Then a name starts with the
	 * series, and the data table has one row per point.
	 */
	list?: boolean;
	/**
	 * For a mark whose points with the same category or x value are at one place on that axis: a
	 * tooltip with `mode="x"` shows them together. It draws a rule at that place for `rule`, but not
	 * for `bar`, which shows the place itself. Without it, the tooltip shows the nearest point.
	 */
	row?: 'rule' | 'bar';
	/**
	 * The shape of the dots of a series, for the legend: its name, and the `d` attribute of a path
	 * with its center at 0,0 that fits in 12 pixels.
	 */
	symbol?: (series: number) => { name: ChartSymbol; d: string };
	/**
	 * The share of a point in the total of its series, as text, for a mark that shows parts of a
	 * whole, as the arc mark does. It is empty when the total is 0. Then the names and the data
	 * table add the share, the legend lists the x values, and all of the arrows move in the series.
	 */
	share?: (point: ChartPoint) => string;
	/**
	 * The data table of the mark, for a mark whose points hold other values than an x and a y value.
	 * `rowHeader` is the header of the first column from the consumer.
	 */
	table?: (rowHeader?: string) => ChartTable;
	/**
	 * The labels and the texts that the mark adds to a point of a different mark, for example the
	 * interval of an error bar. The tooltip and the data table show them. Such a mark has no points.
	 */
	note?: (point: ChartPoint) => ChartTexts['values'];
	/** The steps of the colors of the mark, for `Chart.ColorLegend`. */
	steps?: () => ChartColorStep[];
};

/** One step of a color scale. */
export type ChartColorStep = {
	/** The index of the step, from 0. The cells of the step have it in `data-step`. */
	step: number;
	/** The smallest and the largest value of the step. */
	from: number;
	to: number;
	/** The place of the middle of the step in the domain, from 0 to 1. */
	value: number;
	/** The two values as text. */
	label: string;
};

/**
 * A rule, as it registers with the root. A rule is not a mark: it has no points, and the keyboard
 * does not stop on it.
 */
export type ChartRule = {
	/** The id of the element with the description of the rule. */
	readonly id: string;
	/** The text of the rule, for example "Target". */
	readonly label: string;
	/** The value as text, in the format of its axis. It is empty when the rule makes no line. */
	readonly text: string;
	/** The value, when it goes into the domain of its axis: a number or a date. */
	extent: () => ChartExtent;
	/** The text that the rule adds to the name of a point. It can be empty. */
	note: (point: ChartPoint) => string;
};

/** One series of a mark with points, in the order of the keyboard. */
export type ChartEntry = {
	mark: string;
	series: number;
	points: ChartPoint[];
	horizontal: boolean;
	/**
	 * The share of a point as text, for a mark that shows parts of a whole. Then all of the arrows
	 * move in the series.
	 */
	share?: ChartMark['share'];
};

/** A tick of an axis. */
export type ChartTick = {
	/** The value, as a number. A date is its time in milliseconds. */
	value: number;
	/** The position on the axis, in pixels. */
	position: number;
	/** The text of the label. */
	label: string;
};

/** The space around the plot, in pixels. */
export type ChartMargin = { top: number; right: number; bottom: number; left: number };

/** The attributes of the element of a point. A mark spreads them on the element. */
export type PointAttributes = {
	id: string;
	role: 'img';
	tabindex: 0 | -1;
	'aria-label': string;
	'aria-current': 'true' | undefined;
	'data-focused': 'true' | undefined;
	'data-focus-visible': 'true' | undefined;
	'data-selected': 'true' | undefined;
};

// The channels of the root are typed by `Chart.Root`; the context does not know `T`.
/* eslint-disable @typescript-eslint/no-explicit-any */
export type ChartContext = {
	/** The instance id. Every id of the parts is made from it. */
	readonly instanceId: string;
	readonly data: readonly any[];
	readonly x: Channel<any, ChartValue> | undefined;
	readonly y: Channel<any, ChartValue> | undefined;
	readonly series: Channel<any, string> | undefined;
	readonly key: Channel<any, ChartValue> | undefined;
	/** The name of the x channel for a user, for example "Weight (lb)", or `undefined`. */
	readonly xLabel: string | undefined;
	/** The name of the y channel for a user, or `undefined`. */
	readonly yLabel: string | undefined;
	/** The locale of the values in names, ticks, the tooltip and the data table. */
	readonly locale: string | undefined;
	/** The size of the SVG, in pixels. */
	readonly width: number;
	/**
	 * Whether the width is not known yet: there is no `width` prop and no measure. On the server and
	 * before the first measure, CSS takes the drawing of the default width to the width of the SVG.
	 */
	readonly fluid: boolean;
	/**
	 * The drawing of a mark with even proportions, which must not stretch: a circle, or the width and
	 * the height of a drawing that gets larger with its box, as a map. `undefined` without such a mark.
	 */
	readonly shape: 'circle' | readonly [width: number, height: number] | undefined;
	/** Tells that a mark has even proportions. Without `size`, the mark is a circle. */
	keepShape(size?: () => readonly [width: number, height: number]): void;
	/**
	 * The `transform-origin` of a text at `x`, `y`: the point that stays in place while the drawing
	 * is stretched. `undefined` when the width is known.
	 */
	origin(x: number, y: number): string | undefined;
	/**
	 * Whether the marks can show: `false` in a chart that starts in the browser, until the first
	 * measure of its axes. Then a mark is made once, with the final margins.
	 */
	readonly settled: boolean;
	readonly height: number;
	readonly margin: ChartMargin;
	readonly xScale: Scale;
	readonly yScale: Scale;
	/** The ticks of each axis. `Chart.Axis` and `Chart.Grid` share them. */
	readonly xTicks: ChartTick[];
	/**
	 * The widths of the labels of `xTicks`, from the horizontal axis. A band scale leaves out the
	 * labels that would touch.
	 */
	set labelWidths(widths: ReadonlyMap<string, number> | undefined);
	readonly yTicks: ChartTick[];
	/**
	 * Asks for space around the plot, for the labels of an axis. The margin of a side is the
	 * largest space that a part asks for, unless the consumer gives the margin.
	 */
	reserve(needs: Partial<ChartMargin>): {
		update(needs: Partial<ChartMargin>): void;
		unregister(): void;
	};
	/** What only a server needs: the browser measures instead. */
	readonly server?: {
		/**
		 * Tells that a guide will read a scale. An axis gives its side, the size of a tick with its
		 * space, and its label. The chart then guesses the space for the labels.
		 */
		guide(side?: keyof ChartMargin, reach?: number, label?: string): void;
		/**
		 * Adds the needs of a part that come from the width between the side margins: the browser
		 * updates a reservation instead.
		 */
		need(of: (left: number, right: number) => Partial<ChartMargin>): void;
		/** Tells that a part lists the marks, thus it must not miss the ones that come after it. */
		list(): void;
		/** Tells that a part adds a text to the names of the points, also of those before it. */
		note(): void;
		/** The rules for the name of a point, also the ones that have not started again. */
		rules(): ReadonlyArray<ChartRule>;
	};
	/** The id of the `Chart.Title` element, when one is in the DOM. */
	titleId: string | null;
	/** An x value as a number for the x scale: a date is its time, and a category is its index. */
	toX(value: ChartValue): number;
	/** A y value as a number for the y scale. */
	toY(value: ChartValue): number;
	/** Adds a mark. The root reads its functions again each time the data changes. */
	register(mark: ChartMark): { id: string; unregister(): void };
	/** Adds a rule. It returns the function that removes it. */
	rule(rule: ChartRule): () => void;
	/** The rules that make a line, in mount order. The plot lists their ids in `aria-describedby`. */
	readonly rules: ReadonlyArray<ChartRule>;
	/** The marks, in mount order. A part reads their series, for example a legend. */
	readonly marks: ReadonlyArray<ChartMark>;
	/** The series of all of the marks with points, in the order of the keyboard. */
	readonly entries: ReadonlyArray<ChartEntry>;
	/** The id of the element of a point. */
	pointId(mark: string, series: number, index: number): string;
	/** The point with the id, or `null`. */
	pointAt(id: string | null): ChartPoint | null;
	/** The entry and the index of the point with the id, or `null`. */
	locate(id: string | null): { entry: ChartEntry; index: number } | null;
	/** The position in pixels where the tooltip of a point points, from its mark. */
	anchor(mark: string, series: number, index: number): ChartAnchor | null;
	/** The id of the point nearest to a position on the screen, within 40 pixels, or `null`. */
	nearest(clientX: number, clientY: number): string | null;
	/**
	 * An x value (as a number for the x scale) as text, in the format of the chart. A category that
	 * no point has is not on the scale: give its name.
	 */
	formatX(value: number | string): string;
	/** The same for a y value. */
	formatY(value: number | string): string;
	/** The point that has the focus, and whether it shows the focus ring. */
	readonly focus: { id: string | null; visible: boolean };
	/** Whether the point is the selected point. */
	isSelected(point: ChartPoint): boolean;
	/** The SVG element of `Chart.Plot`. */
	plotElement: SVGSVGElement | null;
	/** The attributes of the element of a point. */
	point(mark: string, series: number, index: number, point: ChartPoint): PointAttributes;
	/** The accessible name and description of the chart, for the `Chart.Plot` element. */
	readonly labels: {
		'aria-label': string | undefined;
		'aria-labelledby': string | undefined;
		'aria-describedby': string | undefined;
	};
	/** The handlers of the `Chart.Plot` element. */
	readonly plotHandlers: {
		onkeydown(event: KeyboardEvent): void;
		onfocusin(event: FocusEvent): void;
		onfocusout(event: FocusEvent): void;
		onpointerup(event: PointerEvent): void;
		onclick(event: MouseEvent): void;
	};
};
/* eslint-enable @typescript-eslint/no-explicit-any */

const KEY = Symbol('human-kit-chart');

export function setChartContext(context: ChartContext) {
	setContext(KEY, context);
}

/** The context of the closest `Chart.Root`, or `undefined` outside one. */
export function getChartContext(): ChartContext | undefined {
	return getContext<ChartContext | undefined>(KEY);
}

/** The context of the closest `Chart.Root`. It throws outside one. */
export function useChartContext(part: string): ChartContext {
	const context = getChartContext();
	if (!context) throw new Error(`${part} must be inside Chart.Root.`);
	return context;
}

/**
 * What the built-in marks need to write the attributes of their points. It is not part of the
 * public context: `point` there makes an object for each point, and a chart with many points must
 * keep nothing for each one.
 */
export type ChartPoints = {
	/** The accessible name of a point of a mark. */
	label(mark: string, point: ChartPoint): string;
	/** The state of the point with the id, for `stateAttributes`. */
	state(id: string, point: ChartPoint): number;
};

/**
 * The attributes of a point for its state: the sum of 1 for the tab stop, 2 for the focus, 4 for
 * the focus ring and 8 for the selection. One number is equal to itself, thus a point whose state
 * does not change has nothing to update.
 */
export function stateAttributes(state: number) {
	const has = (part: number) => (state & part ? ('true' as const) : undefined);
	return {
		// The points are a roving tab stop: one has 0, the rest -1.
		tabindex: state & 1 ? (0 as const) : (-1 as const),
		'aria-current': has(8),
		'data-focused': has(2),
		'data-focus-visible': has(4),
		'data-selected': has(8)
	};
}

export type StateAttributes = ReturnType<typeof stateAttributes>;

const POINTS = Symbol('human-kit-chart-points');

export function setChartPoints(points: ChartPoints) {
	setContext(POINTS, points);
}

export function getChartPoints(): ChartPoints {
	return getContext<ChartPoints>(POINTS);
}

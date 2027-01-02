<script lang="ts" generics="T">
	import { textWidth } from '../internal/text-width.js';
	import { onDestroy, untrack } from 'svelte';
	import { getLocaleContext } from '../../locale-provider/context.js';
	import { hasModifier, move } from '../internal/navigation.js';
	import { focusFromPointer, isFocusVisible, onModalityChange } from '../internal/modality.js';
	import { read } from '../internal/channel.js';
	import { drawingOf } from '../internal/drawing.js';
	import { browser, dev } from '../../internal/environment.js';
	import { onResize } from '../internal/resize.js';
	import { isValue } from '../internal/series.js';
	import { scaleLinear } from '../scales/linear.js';
	import type { Scale } from '../scales/types.js';
	import type { ChartRootProps, ScaleOptions, ValueFormat } from '../types.js';
	import {
		setChartContext,
		setChartPoints,
		stateAttributes,
		type ChartContext,
		type ChartEntry,
		type ChartMargin,
		type ChartMark,
		type ChartPoint,
		type ChartRule,
		type ChartTick,
		type ChartValue,
		type StateAttributes
	} from './context.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';
	import { renderTwice } from '../../primitives/render-twice.js';

	const generatedId = $props.id();
	// No `fromStore`: it takes all of `svelte/store` into a chart without a provider.
	let provided = $state.raw<string>();
	const stop = getLocaleContext()?.locale.subscribe((value) => (provided = value));
	if (stop) onDestroy(stop);

	let {
		id: idProp,
		data = [],
		x,
		y,
		series,
		key,
		xScale: xScaleOptions,
		yScale: yScaleOptions,
		width: widthProp,
		height = 300,
		margin: marginProp,

		focused: focusedProp = $bindable(null),
		selected: selectedProp = $bindable(null),
		onSelect,
		locale,
		xFormat,
		yFormat,
		xLabel,
		yLabel,
		'aria-label': ariaLabel,
		'aria-labelledby': ariaLabelledBy,
		'aria-describedby': ariaDescribedBy,
		children,
		class: className = '',

		element = $bindable(),
		context = $bindable(),
		...restProps
	}: ChartRootProps<T> = $props();

	// The provider also counts for the numbers and the dates: an app that gives it one `locale` gets
	// the same texts from its server and from each browser.
	const shownLocale = $derived(locale ?? provided);

	const keptFocused = keptProp(
		() => [restProps.valueOf(), restProps],
		'focused',
		() => focusedProp,
		(next) => (focusedProp = next)
	);
	const keptSelected = keptProp(
		() => [restProps.valueOf(), restProps],
		'selected',
		() => selectedProp,
		(next) => (selectedProp = next)
	);

	const instanceId = untrack(() => idProp) ?? generatedId;
	// Svelte makes the ids "c1", "c2" in the browser. An id from a server always has an "s".
	const client = !generatedId.includes('s');

	/**
	 * A map that the parts of the chart add to. A read of `all` depends on each entry: the parts
	 * change it only when they start and stop, thus one signal is enough.
	 */
	function registry<K, V>() {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- `version` makes it reactive.
		const map = new Map<K, V>();
		let version = $state.raw(0);
		return {
			get all() {
				void version;
				return map;
			},
			set(key: K, value: V) {
				map.set(key, value);
				version++;
			},
			delete(key: K) {
				map.delete(key);
				version++;
			}
		};
	}

	// A server writes the parts in the order of the markup, and there a `$derived` keeps the value of
	// its first read. Thus a grid before the marks makes the scales without the values of the marks.
	// When a part changes them, the server renders the chart again with what all of the parts gave.
	let turn = 0;
	// A mark with even proportions, as a circle: a stretch would make an ellipse. It gives the size
	// of its drawing, or nothing for the square of a circle. Without such a mark, `null`.
	let shape: (() => readonly [number, number] | undefined) | null = $state.raw(null);
	/** A `$derived` that depends on the parts. A server makes it again for the second render. */
	function live<T>(make: () => T): () => T {
		if (browser) {
			const value = $derived.by(make);
			return () => value;
		}
		let value: T;
		let madeAt = -1;
		return () => {
			if (madeAt !== turn) [value, madeAt] = [make(), turn];
			return value;
		};
	}

	/**
	 * The width of the SVG before the first measure, on the server and at hydration: that of a chart
	 * on a phone of 412 px. CSS takes the drawing to the width of the box, with no script.
	 */
	const DEFAULT_WIDTH = 320;
	let measuredWidth = $state.raw(0);
	const width = $derived(widthProp ?? (measuredWidth || DEFAULT_WIDTH));
	const fluid = $derived(widthProp === undefined && !measuredWidth);

	// The space that each axis needs for its labels. The largest need of a side is its margin.
	const SIDES = ['top', 'right', 'bottom', 'left'] as const;
	const MIN_MARGIN = 8;
	/** The space of the label of an axis and its gap, for the same text. */
	const LABEL_SIZE = 26;
	/** The usual size of a tick and its space. */
	const TICK_SIZE = 9;
	const reserved = registry<object, number[]>();
	// The needs that the axes measured in this pass of the start. They go in together: with a change
	// between two axes, the second one would measure a page that still shows the last margins.
	const waiting: (() => void)[] = [];
	// A chart that starts in the browser first shows its axes with a guess of their size, measures
	// them, and then moves each part, sometimes more than once. The marks wait for the pass of
	// effects that moves no margin: they are made once, at their final place, and the measures read
	// a plot without their points. A chart from the markup of a server has its marks already.
	// `pass` is 0 when the margins are settled.
	let pass = $state.raw(0);
	let seen: string | undefined;
	$effect(() => {
		// The effects of the axes run before this one. Look again after their next pass.
		for (const apply of waiting.splice(0)) apply();
		if (pass) pass = seen === (seen = sizes()) ? 0 : pass + 1;
	});
	/** The needs of a part in the order of the sides. */
	const listOf = (needs: Partial<ChartMargin>) => SIDES.map((side) => needs[side] ?? 0);
	// The sizes are a text: a measure that moves no margin, as the second measure of an axis does,
	// must not make the scales and the marks again. The boxes of the browser have the precision of a
	// short float: without the 0.01, a need of 10 px can read 10.00001 and take 11 px.
	const sizes = live(() => {
		const needs = [...reserved.all.values()];
		if (!browser) {
			needs.push(guess());
			const [left, right] = [3, 1].map((i) =>
				Math.ceil(marginProp?.[SIDES[i]] ?? Math.max(MIN_MARGIN, ...needs.map((need) => need[i])))
			);
			for (const of of late) needs.push(listOf(of(left, right)));
		}
		return SIDES.map(
			(side, i) =>
				marginProp?.[side] ??
				Math.max(MIN_MARGIN, ...needs.map((need) => Math.ceil(need[i] - 0.01)))
		).join();
	});
	const margin = live((): ChartMargin => {
		const [top, right, bottom, left] = sizes().split(',').map(Number);
		// In a box that is too small for the labels, the plot has no size. A larger margin would turn
		// the ranges around, and the marks would go out of the chart.
		return {
			top,
			right: Math.min(right, width - left),
			bottom: Math.min(bottom, height - top),
			left
		};
	});

	// The marks, in mount order. The series names in the order of their first appearance in the
	// marks are the order of the legend.
	const marks = registry<string, ChartMark>();
	let markCount = 0;

	// The rules, in mount order. A rule is not a mark: it is not in `entries`, thus the keyboard
	// does not stop on it, and the parts that read the first mark do not see it.
	const rules = registry<ChartRule, 0>();
	// The rules that make a line. A function and not a `$derived`: on a server, a `$derived` keeps
	// the value of its first read, and the plot reads it before the rules in it start.
	const ruleList = () => [...rules.all.keys()].filter((rule) => rule.text);
	// A second render of a server writes the names of the points before the rules start again: the
	// ones of the first render give their texts until then.
	let earlier: ChartRule[] = [];
	const noting = () => {
		const now = [...rules.all.keys()];
		return now.concat(earlier.slice(now.length));
	};

	const entries = live(() => {
		const out: ChartEntry[] = [];
		for (const [mark, m] of marks.all) {
			const horizontal = m.horizontal?.() ?? false;
			const share = m.share;
			m.read().forEach(({ points }, series) => {
				if (points[0]) out.push({ mark, series, points, horizontal, share });
			});
		}
		// The keyboard goes through the series in the order of the legend: the series of the same
		// name in two marks come one after the other. The sort is stable, thus the marks keep their order.
		const order = out.map((entry) => entry.points[0].series);
		return out.sort(
			(a, b) => order.indexOf(a.points[0].series) - order.indexOf(b.points[0].series)
		);
	});

	function pointId(mark: string, series: number, index: number) {
		return `chart-${instanceId}-${mark}-${series}-${index}`;
	}

	// The place of each point for the keyboard: its value along the series, then across it. It
	// changes only with the data, thus a key press does not make it again.
	const places = live(() =>
		entries().map((e) =>
			e.points.map((p) =>
				e.horizontal ? ([toY(p.y), toX(p.x)] as const) : ([toX(p.x), toY(p.y)] as const)
			)
		)
	);

	/**
	 * The entry of the point with the id, its place in `entries` and the index of the point, or
	 * `null`. The id holds the place, thus the chart keeps no table of the ids of its points.
	 */
	function locate(id: string | null | undefined) {
		// The instance id can have a hyphen, thus the place is read from the end.
		const [index, s, mark] = (id ?? '').split('-').reverse();
		const series = entries().findIndex((e) => e.mark === mark && e.series === +s);
		const entry = entries()[series];
		// The id made from the place again must be the id: "01" is not the index of a point.
		return entry?.points[+index] && id === pointId(mark, +s, +index)
			? { entry, series, index: +index }
			: null;
	}

	// The values of the domains. On a server, a `$derived` keeps the value of its first read, and
	// the parts read it in markup order. Thus the values of the root come from its own props, which
	// are complete before the first part starts. Only a mark with data or channels of its own, or a
	// stack, adds values through its registration.
	const rootValues = $derived.by(() => {
		const out: { x: ChartValue[]; y: ChartValue[] } = { x: [], y: [] };
		if (x && y) {
			data.forEach((row, index) => {
				const xv = read(x, row, index);
				const yv = read(y, row, index);
				if (!isValue(xv) || !isValue(yv)) return;
				out.x.push(xv);
				out.y.push(yv);
			});
		}
		return out;
	});
	const extents = live(() =>
		[...marks.all.values(), ...rules.all.keys()].flatMap((m) => (m.extent ? [m.extent()] : []))
	);

	/** What the chart makes from the values of one channel. */
	type AxisState = {
		/** Whether some value is a category. */
		readonly categorical: boolean;
		readonly scale: Scale;
		readonly ticks: ChartTick[];
		/** A value as a number: a date is its time, and a category is its index. */
		toNumber: (value: ChartValue) => number;
		/** A number of the scale as text. A category that is not on the scale is its own text. */
		format: (value: number | string) => string;
	};

	/**
	 * `spacing` is the space in pixels for one tick. The axis of the values starts at zero and ends
	 * at a round value.
	 */
	function makeAxis(
		field: 'x' | 'y',
		getOptions: () => ScaleOptions | undefined,
		getFormat: () => ValueFormat | undefined,
		getRange: () => [number, number],
		spacing: number
	): AxisState {
		// Without values from the marks, the values are the array of the root itself: a mark that
		// starts after the axes, and adds no value, must not make the scales and the ticks again.
		const raw = live(() => {
			const own = rootValues[field];
			const more = extents().flatMap((e) => e[field] ?? []);
			return more.length ? [...own, ...more] : own;
		});
		// The categories, in the order of their first appearance, and their indexes.
		const categories = live(() => {
			const names = [...new Set(raw().filter((v): v is string => typeof v === 'string'))];
			return { names, index: new Map(names.map((name, i) => [name, i])) };
		});
		// Only a category reads the categories: a mark calls this for each point, and a number must
		// cost no signal read.
		const toNumber = (value: ChartValue) =>
			typeof value === 'string' ? (categories().index.get(value) ?? NaN) : +value;
		// A function, not a signal: only the scale and the format read these, when the chart makes
		// them. To keep a second copy of the values is much of the memory of a long line.
		const values = () => raw().map(toNumber);
		const countOf = ([from, to]: readonly [number, number], space: number) =>
			Math.max(2, Math.round(Math.abs(to - from) / space));

		const scale = live(() => {
			// Categories on y put the values on x.
			const ofValues = (field === 'x') === yAxis.categorical;
			const range = getRange();
			const {
				type = scaleLinear,
				domain: given,
				padding,
				zero,
				nice = ofValues
			} = getOptions() ?? {};
			// Without values there is no domain, thus the axis has no ticks: a scale has none from NaN.
			const all = raw().length ? values() : [NaN];
			const domain: [number, number] = given
				? [+given[0], +given[1]]
				: [all.reduce((a, b) => Math.min(a, b)), all.reduce((a, b) => Math.max(a, b))];
			const settings = { categories: categories().names, padding };
			let made = type(domain, range, settings);
			// The zero of a time scale is the year 1970: only a consumer can ask for it.
			if (!given && (zero ?? (ofValues && made.kind !== 'time'))) {
				made = type([Math.min(0, domain[0]), Math.max(0, domain[1])], range, settings);
			}
			// Along x, the round values of the domain of a chart without `width` do not depend on the
			// width: a server, which does not know it, then draws the marks of the browser.
			const unknown = field === 'x' && widthProp === undefined;
			const rounding = unknown ? 5 : countOf(range, spacing);
			return nice ? type(made.nice(rounding), range, settings) : made;
		});

		// The warnings are for development: a build for production has no effect for them.
		if (dev) {
			$effect(() => {
				if (raw()[0] instanceof Date && scale().kind !== 'time') {
					console.warn(
						`Chart.Root: the ${field} values are dates, but the ${field} scale is not a time scale. Import \`scaleTime\` from "@human-kit/ui/chart/scales/time" and give \`${field}Scale={{ type: scaleTime }}\`.`
					);
				}
				if (typeof raw()[0] === 'string' && scale().kind !== 'band') {
					console.warn(
						`Chart.Root: the ${field} values are categories, but the ${field} scale is not a band scale. Import \`scaleBand\` from "@human-kit/ui/chart/scales/band" and give \`${field}Scale={{ type: scaleBand }}\`.`
					);
				}
			});
		}

		// The range of a scale has no part in the format of its values: a change of the margins or of
		// the width keeps the domain as text, thus the names of the points are not written again.
		const domain = live(() => scale().domain.join());
		const full = live((): AxisState['format'] => {
			// The format depends on the domain and the type, not on the scale.
			void [domain(), getOptions()?.type];
			const made = untrack(scale);
			const format = getFormat();
			const { names } = categories();
			if (typeof format !== 'function') {
				return made.valueFormat(values(), shownLocale, format) as AxisState['format'];
			}
			return (value) =>
				format(
					made.kind === 'time'
						? new Date(value)
						: typeof value === 'string'
							? value
							: (names[value] ?? value)
				);
		});

		const ticks = live(() => {
			const made = scale();
			const count = countOf(made.range, spacing);
			// A format from the consumer is also the format of the ticks.
			const label = getFormat() ? full() : made.tickFormat(count, shownLocale);
			// A category is a name, not a step on a line: show each one while it has room. Across a
			// vertical axis a name needs one line of text; along a horizontal one it needs its width.
			return made
				.ticks(made.kind === 'band' ? countOf(made.range, spacing * 0.4) : count)
				.map((value) => ({ value, position: made(value), label: label(value) }));
		});

		return {
			get categorical() {
				return categories().names.length > 0;
			},
			get scale() {
				return scale();
			},
			get ticks() {
				return ticks();
			},
			toNumber,
			format: (value) => full()(value)
		};
	}

	// Categories on one axis make a bar chart likely, thus the other axis starts at zero. A vertical
	// axis of categories goes from the top down, in the order of reading. About one tick for each 80
	// pixels of a horizontal axis, and each 40 of a vertical one.
	const xAxis: AxisState = makeAxis(
		'x',
		() => xScaleOptions,
		() => xFormat,
		() => [margin().left, width - margin().right],
		80
	);
	const yAxis: AxisState = makeAxis(
		'y',
		() => yScaleOptions,
		() => yFormat,
		() =>
			yAxis.categorical
				? [margin().top, height - margin().bottom]
				: [height - margin().bottom, margin().top],
		40
	);
	const toX = xAxis.toNumber;
	const toY = yAxis.toNumber;
	// The widths of the labels along x, from the axis. A band scale leaves out the labels that would
	// touch. The ticks go out here, not in the axis, thus the grid has the same ones.
	let labelWidths: ReadonlyMap<string, number> | undefined = $state.raw();
	const xTicks = live(() => xAxis.scale.thin?.(xAxis.ticks, labelWidths) ?? xAxis.ticks);

	// The browser measures its container and the labels. A server cannot, but a chart from a server
	// must not move at hydration, thus it gets as near as it can. A browser build drops this code.
	/** The space of each axis without the labels of its ticks, by its side. */
	const axes: Partial<ChartMargin> = {};
	let guided = false;
	let listed = false;
	let noted = false;
	/** The needs of parts that come from the width between the side margins. */
	const late: ((left: number, right: number) => Partial<ChartMargin>)[] = [];

	/** The needs of the axes, from the texts of their labels. */
	function guess() {
		const needs: ChartMargin = { top: 0, right: 0, bottom: 0, left: 0 };
		if (!guided) return listOf(needs);
		const spaces = { ...axes };
		// The first guide that reads a scale can come before the axes: they are the usual ones.
		if (!turn) {
			if (!('top' in axes)) spaces.bottom ??= TICK_SIZE + (xLabel ? LABEL_SIZE : 0);
			if (!('right' in axes)) spaces.left ??= TICK_SIZE + (yLabel ? LABEL_SIZE : 0);
		}
		// The scales of the chart need the margins, thus the guess has scales of its own.
		const [start, end] = [40, width - MIN_MARGIN];
		const widthOf = ({ label }: ChartTick) => textWidth(label);
		// The sides along x first: the range of y, and thus its ticks, is between their margins.
		for (const side of ['top', 'bottom', 'left', 'right'] as const) {
			const space = spaces[side];
			if (space === undefined) continue;
			if (side === 'left' || side === 'right') {
				const { ticks } = makeAxis(
					'y',
					() => yScaleOptions,
					() => yFormat,
					() => {
						const range: [number, number] = [
							Math.max(needs.top, MIN_MARGIN),
							height - Math.max(needs.bottom, MIN_MARGIN)
						];
						return yAxis.categorical ? range : [range[1], range[0]];
					},
					40
				);
				// Without values, the axis has the space of a short label.
				const size = ticks[0] ? Math.max(...ticks.map(widthOf)) : 31;
				needs[side] = Math.max(needs[side], space + size);
			} else {
				const { ticks } = makeAxis(
					'x',
					() => xScaleOptions,
					() => xFormat,
					() => [start, end],
					80
				);
				// A line of text is 12 px. The date of a time can have a second line.
				needs[side] = space + 12 + (ticks.some(({ label }) => label.includes('\n')) ? 14 : 0);
				// The middle of a label is at its tick, thus the last one can go out of the plot.
				const last = ticks.at(-1);
				if (last) needs.right = Math.max(needs.right, last.position + widthOf(last) / 2 - end);
			}
		}
		return listOf(needs);
	}

	const server: ChartContext['server'] = browser
		? undefined
		: {
				need: (of) => void late.push(of),
				guide(side, reach = TICK_SIZE, label) {
					guided = true;
					if (side) axes[side] = reach + (label ? LABEL_SIZE : 0);
				},
				list: () => (listed ||= !markCount),
				note: () => (noted ||= markCount > 0),
				rules: () => noting().filter((rule) => rule.text)
			};
	/** The children on a server: one time, or two times when a part changed what comes before it. */
	const twice = () =>
		children &&
		renderTwice(children, () => {
			const known = () => [sizes(), xAxis.scale.domain, yAxis.scale.domain].join();
			const first = known();
			turn++;
			const again = first !== known() || (fluid && !!shape) || (listed && !!markCount) || noted;
			// The parts register again. A mark takes the id, and the place, that it had.
			markCount = 0;
			if (again) earlier = [...rules.all.keys()];
			rules.all.clear();
			return again;
		});

	/** A value as text, after the label of its channel when there is one. */
	const labelled = (label: string | undefined, text: string) => (label ? `${label} ${text}` : text);

	/**
	 * The accessible name of a point: the category or the x value first, then the series and the
	 * value. On a mark of single points, the series comes first, and then the two values.
	 */
	function pointLabel(id: string, point: ChartPoint) {
		const mark = marks.all.get(id);
		const texts = [
			labelled(xLabel, xAxis.format(toX(point.x))),
			labelled(yLabel, yAxis.format(toY(point.y)))
		];
		if (mark?.horizontal?.()) texts.reverse();
		texts.splice(mark?.list ? 0 : 1, 0, point.series);
		// The share of a slice and the texts of the rules come last. An empty text adds nothing.
		if (mark?.share) texts.push(mark.share(point));
		for (const rule of noting()) texts.push(rule.note(point));
		return texts.filter(Boolean).join(', ');
	}

	// The point that has the tab stop. Without a valid one, the first point has it.
	let activeId: string | null = $state.raw(null);
	const tabStopId = live(() => {
		const [first] = entries();
		return locate(activeId) ? activeId : first ? pointId(first.mark, first.series, 0) : null;
	});
	let focusedId: string | null = $state.raw(null);
	let focusVisible = $state.raw(false);
	let plotElement: SVGSVGElement | null = $state.raw(null);
	/** The element of a point. In a shadow root, the document does not find it. */
	const elementOf = (id: string | null) =>
		plotElement?.getElementById(id ?? '') as SVGElement | null | undefined;

	function pointAt(id: string | null): ChartPoint | null {
		const found = locate(id);
		return found ? found.entry.points[found.index] : null;
	}

	/**
	 * Whether the point is the selected point: the same key and series. The test does not use the
	 * identity of the row, because a parent that holds `selected` in a `$state` gets a proxy of it,
	 * and a proxy is not equal to its row.
	 */
	function isSelected(point: ChartPoint) {
		const selected = keptSelected.value;
		return selected?.series === point.series && selected.key === point.key;
	}

	/** The state of a point, for `stateAttributes`. */
	function pointState(id: string, point: ChartPoint) {
		return (
			(id === tabStopId() ? 1 : 0) +
			(id === focusedId ? (focusVisible ? 6 : 2) : 0) +
			(isSelected(point) ? 8 : 0)
		);
	}

	function targetId(event: Event) {
		const id = (event.target as Element | null)?.id;
		return locate(id) ? id! : null;
	}

	/**
	 * The id of the point nearest to a position on the screen, within 40 pixels. A point can be
	 * small, thus a pointer or a finger near it is enough. A bar is a point with an area: the
	 * distance goes to its edge, thus all of the bar is under the pointer, not only its end.
	 */
	function nearest(clientX: number, clientY: number): string | null {
		if (!plotElement) return null;
		const [left, top, size] = drawingOf(plotElement, width, height);
		const [px, py] = [(clientX - left) / size, (clientY - top) / size];
		let best: string | null = null;
		let distance = 40 * 40;
		// By index: to take an array apart runs an iterator, and this is for each point at each move.
		const to = (at: readonly [number, number, ...unknown[]]) => {
			const d = (at[0] - px) ** 2 + (at[1] - py) ** 2;
			// A dot on a bar is a small part of it. Less than 8 pixels from the dot, the distance is
			// below zero: the dot comes before the bar.
			return d < 64 ? d / 64 - 1 : d;
		};
		for (const entry of entries()) {
			const mark = marks.all.get(entry.mark)!;
			for (let index = 0; index < entry.points.length; index++) {
				const d =
					mark.distance?.(entry.series, index, px, py) ?? to(mark.anchor(entry.series, index));
				// The pointer can be in two marks. The last one is on top.
				if (d <= distance) [best, distance] = [pointId(entry.mark, entry.series, index), d];
			}
		}
		return best;
	}

	/** Selects the point, or clears the selection when the point is already selected. */
	function select(id: string) {
		const point = pointAt(id) as ChartPoint<T> | null;
		if (!point) return;
		keptSelected.value = isSelected(point) ? null : point;
		onSelect?.(point);
	}

	// After an update, `selected` is the point that has its key now, with its new values. When no
	// point has the key, the selection is empty. A chart without points keeps it: the rows can go
	// and come back, as in a reload. A point with the same values is not written: when the consumer
	// makes the rows from the selection, each write gives new rows, and that does not end.
	$effect(() => {
		const selected = keptSelected.value;
		if (!selected || !entries()[0]) return;
		const text = (point: ChartPoint | null) => JSON.stringify(point, ['index', 'x', 'y']);
		const found = entries()
			.flatMap((entry) => entry.points)
			.filter(isSelected);
		if (!found.some((point) => text(point) === text(selected))) {
			keptSelected.value = (found[0] ?? null) as ChartPoint<T> | null;
		}
	});

	// A mark keeps the element of a point by its key, but the id of a point is its place. Thus
	// after a data update, the root reads the id of the element of the tab stop again. When the
	// element is not in the data, the tab stop goes to the same place, or to the first point.
	let tab: EventTarget | null = null;
	// An update that moves or removes the focused element moves the focus to the body, and the root
	// gives it back. This is whether that focus had a ring, until the end of the update.
	let lost: boolean | undefined;
	$effect(() => {
		void entries();
		untrack(() => {
			if (!activeId) return;
			const ring = focusedId ? focusVisible : lost;
			const element = (tab as SVGElement | null)?.isConnected
				? (tab as SVGElement)
				: (elementOf(activeId) ?? elementOf(tabStopId()));
			// A browser can remove the focused element without an event.
			if (!element) return leave();
			tab = element;
			activeId = element.id;
			if (ring === undefined) return;
			focusedId = activeId;
			keptFocused.value = pointAt(activeId) as ChartPoint<T> | null;
			// The user did not ask to go to the point: the page does not scroll, and no ring comes.
			if (ring) element.focus({ preventScroll: true });
			else focusFromPointer(element);
		});
	});
	/** Clears the state of the focus. */
	function leave() {
		focusedId = null;
		focusVisible = false;
		keptFocused.value = null;
	}

	$effect(() => {
		if (!focusedId) return;
		return onModalityChange(() => {
			focusVisible = isFocusVisible(elementOf(focusedId));
		});
	});

	// On a mark with its categories on the y axis, the vertical arrows move in the series. On a
	// mark of parts of a whole, all of the arrows do, because it has one series.
	const TURN: Record<string, string> = {
		ArrowDown: 'ArrowRight',
		ArrowUp: 'ArrowLeft',
		ArrowRight: 'ArrowDown',
		ArrowLeft: 'ArrowUp'
	};

	const NAVIGATION = /^(Arrow(Left|Right|Up|Down)|Home|End|Page(Up|Down))$/;

	let lifted: MouseEvent | null = null;
	const plotHandlers: ChartContext['plotHandlers'] = {
		onkeydown(event) {
			const id = targetId(event);
			if (!id) return;
			const { key } = event;
			if (key === 'Enter' || key === ' ') {
				event.preventDefault();
				select(id);
				return;
			}
			// A navigation key is for the chart also when the point cannot move: the page must not scroll.
			if (hasModifier(event) || !NAVIGATION.test(key)) return;
			event.preventDefault();
			const position = locate(id)!;
			const { horizontal, share } = position.entry;
			const next = move(
				places(),
				position,
				(share ? /Down|Up/.test(key) : horizontal) ? (TURN[key] ?? key) : key
			);
			if (!next) return;
			const entry = entries()[next.series];
			activeId = pointId(entry.mark, entry.series, next.index);
			elementOf(activeId)?.focus();
		},
		onfocusin(event) {
			const id = targetId(event);
			if (!id) return;
			tab = event.target;
			activeId = id;
			focusedId = id;
			focusVisible = isFocusVisible(event.target as Element);
			keptFocused.value = pointAt(id) as ChartPoint<T> | null;
		},
		onfocusout(event) {
			// A move to another point keeps the state, and focusin changes it. A move to another
			// element, in the plot or out of it, clears the state.
			if (locate((event.relatedTarget as Element | null)?.id)) return;
			if (!event.relatedTarget) {
				lost = focusVisible;
				queueMicrotask(() => (lost = undefined));
			}
			leave();
		},
		onpointerup(event) {
			lifted = event;
		},
		onclick(event) {
			// A pointer selects the point of the tooltip. A browser can move the click of a tap to an
			// element near the finger, thus the place is the one where the finger lifted. A click
			// without a pointer, as from a screen reader, is for its element.
			const { clientX, clientY } = (event.detail && lifted) || event;
			lifted = null;
			const [at, target] = [nearest(clientX, clientY), targetId(event)];
			const id = event.detail ? (at ?? target) : (target ?? at);
			if (id) select(id);
		}
	};

	let titleId: string | null = $state.raw(null);
	// A name from the root wins over the title, as `aria-label` wins over `aria-labelledby`.
	const labels = live(() => ({
		'aria-label': ariaLabel,
		'aria-labelledby': ariaLabel ? undefined : (ariaLabelledBy ?? titleId ?? undefined),
		// The description of each rule comes after the description from the consumer.
		'aria-describedby':
			[ariaDescribedBy, ...ruleList().map((rule) => rule.id)].join(' ').trim() || undefined
	}));

	const ctx: ChartContext = {
		instanceId,
		get data() {
			return data;
		},
		get x() {
			return x;
		},
		get y() {
			return y;
		},
		get series() {
			return series;
		},
		get key() {
			return key;
		},
		get width() {
			return width;
		},
		get fluid() {
			return fluid;
		},
		get shape() {
			return shape ? (shape() ?? 'circle') : undefined;
		},
		keepShape: (size) => (shape = size ?? (() => undefined)),
		origin: (x, y) => (fluid ? `${x}px ${y}px` : undefined),
		get settled() {
			return !pass;
		},
		get height() {
			return height;
		},
		get margin() {
			return margin();
		},
		get xScale() {
			return xAxis.scale;
		},
		get yScale() {
			return yAxis.scale;
		},
		get xTicks() {
			return xTicks();
		},
		set labelWidths(value: ReadonlyMap<string, number> | undefined) {
			labelWidths = value;
		},
		get yTicks() {
			return yAxis.ticks;
		},
		server,
		reserve(needs) {
			const id = {};
			let last = listOf(needs);
			reserved.set(id, last);
			// A mark that is already made does not wait: to remove it would cost more.
			if (!markCount && client) pass = 1;
			// The updates in the current pass: those before the next microtask, thus of one flush of
			// effects. A need belongs to the width of its measure, thus another width starts again.
			let updates = 0;
			let measuredAt = 0;
			// The first measure of an axis has a guess of the place of its label, thus the second one
			// counts too. Later, only the first one of a pass counts for less than one pixel.
			let exact = 2;
			return {
				update(next) {
					const now = untrack(() => width);
					if (measuredAt !== now) {
						measuredAt = now;
						updates = 0;
						queueMicrotask(() => {
							measuredAt = 0;
							exact = 1;
						});
					}
					updates++;
					// The margin changes the ticks, and the ticks change the labels to measure. The needs
					// can flip between two layouts and never settle. Thus after some updates a need only
					// grows: the labels fit in both layouts, and the loop ends.
					const list = listOf(next).map((need, i) => Math.max(need, updates > 5 ? last[i] : 0));
					// A change below one pixel does not count: it stops a loop.
					if (updates <= exact || list.some((need, i) => Math.abs(need - last[i]) >= 1)) {
						last = list;
						const apply = () => reserved.set(id, list);
						if (untrack(() => pass)) waiting.push(apply);
						else apply();
					}
				},
				unregister: () => reserved.delete(id)
			};
		},
		get titleId() {
			return titleId;
		},
		set titleId(value) {
			titleId = value;
		},
		get xLabel() {
			return xLabel;
		},
		get yLabel() {
			return yLabel;
		},
		get locale() {
			return shownLocale;
		},
		toX,
		toY,
		register(mark) {
			const id = `m${markCount++}`;
			marks.set(id, mark);
			return { id, unregister: () => marks.delete(id) };
		},
		get marks() {
			return [...marks.all.values()];
		},
		rule(rule) {
			rules.set(rule, 0);
			return () => rules.delete(rule);
		},
		get rules() {
			return ruleList();
		},
		get entries() {
			return entries();
		},
		pointId,
		pointAt,
		locate,
		anchor: (mark, s, index) => marks.all.get(mark)?.anchor(s, index) ?? null,
		nearest,
		formatX: xAxis.format,
		formatY: yAxis.format,
		get focus() {
			return { id: focusedId, visible: focusVisible };
		},
		isSelected,
		get plotElement() {
			return plotElement;
		},
		set plotElement(value) {
			plotElement = value;
		},
		point(mark, s, index, point) {
			const id = pointId(mark, s, index);
			// A move of the focus compares each point again, but only the two points whose state
			// changes update their element. The name, with its number formats, is not made again.
			const label = $derived(pointLabel(mark, point));
			const state = $derived(pointState(id, point));
			const out = {
				id,
				role: 'img' as const,
				get 'aria-label'() {
					return label;
				}
			};
			// Getters: an object that a component keeps stays up to date.
			for (const name in stateAttributes(0)) {
				const get = () => stateAttributes(state)[name as keyof StateAttributes];
				Object.defineProperty(out, name, { enumerable: true, get });
			}
			return out as typeof out & StateAttributes;
		},
		get labels() {
			return labels();
		},
		plotHandlers
	};

	setChartContext(ctx);

	setChartPoints({ label: pointLabel, state: pointState });

	context = ctx;

	/** The attachment of the figure: its width is the width of the chart. */
	function measured(node: HTMLElement) {
		element = node;
		return onResize(node, () => (measuredWidth = node.clientWidth));
	}
</script>

<figure
	{@attach measured}
	id="chart-{instanceId}"
	class={className}
	data-chart=""
	style:position="relative"
	data-focus-within={focusedId ? 'true' : undefined}
	data-focus-visible={focusVisible ? 'true' : undefined}
	{...restProps}
>
	{@render (browser ? children : twice())?.()}
</figure>

<script lang="ts" generics="T">
	import { flushSync, untrack } from 'svelte';
	import { move } from '../internal/navigation.js';
	import { isFocusVisible, onModalityChange } from '../internal/modality.js';
	import { read } from '../internal/channel.js';
	import { dev } from '../../internal/environment.js';
	import { isValue } from '../internal/series.js';
	import { scaleLinear } from '../scales/linear.js';
	import type { Scale } from '../scales/types.js';
	import type { ChartRootProps, ScaleOptions, ValueFormat } from '../types.js';
	import {
		setChartContext,
		setChartPointState,
		type ChartContext,
		type ChartEntry,
		type ChartMargin,
		type ChartMark,
		type ChartPoint,
		type ChartRule,
		type ChartTick,
		type ChartValue
	} from './context.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';

	const generatedId = $props.id();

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

	/**
	 * A map that the parts of the chart add to. A read of `all` depends on each entry: the parts
	 * change it only when they start and stop, thus one signal is enough.
	 */
	function registry<K, V>() {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- `version` makes it reactive.
		const map = new Map<K, V>();
		let version = $state(0);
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
				if (map.delete(key)) version++;
			}
		};
	}

	/** The width of the SVG before the first measure, on the server and at hydration. */
	const DEFAULT_WIDTH = 640;
	let measuredWidth = $state(0);
	const width = $derived(widthProp ?? (measuredWidth || DEFAULT_WIDTH));
	const fluid = $derived(widthProp === undefined && !measuredWidth);

	// The space that each axis needs for its labels. The largest need of a side is its margin.
	const SIDES = ['top', 'right', 'bottom', 'left'] as const;
	const MIN_MARGIN = 8;
	const reserved = registry<string, Partial<ChartMargin>>();
	let reserveCount = 0;
	// A chart that starts in the browser first shows its axes with a guess of their size, measures
	// them, and then moves each part, sometimes more than once. The marks wait for the pass of
	// effects that moves no margin: they are made once, at their final place, and the measures read
	// a plot without their points. A chart from the markup of a server has its marks already. The
	// id that Svelte makes in the browser starts with "c".
	let settled = $state(true);
	let started = false;
	let pass = $state(0);
	let seen: ChartMargin | undefined;
	$effect(() => {
		void pass;
		started = true;
		if (settled) return;
		// The effects of the axes run before this one. Look again after their next pass.
		if (seen === (seen = margin)) settled = true;
		else pass = untrack(() => pass) + 1;
	});
	const sameNeeds = (a: Partial<ChartMargin>, b: Partial<ChartMargin>) =>
		SIDES.every((side) => Math.abs((a[side] ?? 0) - (b[side] ?? 0)) < 1);
	let lastMargin: ChartMargin | undefined;
	const margin = $derived.by(() => {
		const out: ChartMargin = { top: 0, right: 0, bottom: 0, left: 0 };
		for (const side of SIDES) {
			let size = MIN_MARGIN;
			for (const needs of reserved.all.values()) size = Math.max(size, Math.ceil(needs[side] ?? 0));
			out[side] = marginProp?.[side] ?? size;
		}
		// The same sizes are the same object: a measure that moves no margin, as the second measure
		// of an axis does, must not make the scales and the marks again.
		const last = lastMargin;
		return (lastMargin = last && SIDES.every((side) => last[side] === out[side]) ? last : out);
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

	const entries = $derived.by(() => {
		const out: ChartEntry[] = [];
		for (const [mark, m] of marks.all) {
			const horizontal = m.horizontal?.() ?? false;
			const share = !!m.share;
			m.read().forEach((s, index) => {
				if (s.points.length) out.push({ mark, series: index, points: s.points, horizontal, share });
			});
		}
		// The keyboard goes through the series in the order of the legend: the series of the same
		// name in two marks come one after the other. The sort is stable, thus the marks keep their order.
		const order = [...new Set(out.map((entry) => entry.points[0].series))];
		return out.sort(
			(a, b) => order.indexOf(a.points[0].series) - order.indexOf(b.points[0].series)
		);
	});

	function pointId(mark: string, series: number, index: number) {
		return `chart-${instanceId}-${mark}-${series}-${index}`;
	}

	// The place of each point for the keyboard: its value along the series, then across it. It
	// changes only with the data, thus a key press does not make it again.
	const places = $derived(
		entries.map((e) =>
			e.points.map((p) =>
				e.horizontal ? ([toY(p.y), toX(p.x)] as const) : ([toX(p.x), toY(p.y)] as const)
			)
		)
	);

	/**
	 * The place in `entries` of the point with the id, or `undefined`. The id holds the place, thus
	 * the chart keeps no table of the ids of its points.
	 */
	function positionOf(id: string | null | undefined) {
		// The instance id can have a hyphen, thus the place is read from the end.
		const [index, s, mark] = (id ?? '').split('-').reverse();
		const series = entries.findIndex((e) => e.mark === mark && e.series === +s);
		// The id made from the place again must be the id: "01" is not the index of a point.
		if (entries[series]?.points[+index] && id === pointId(mark, +s, +index)) {
			return { series, index: +index };
		}
	}

	// The values of the domains. On a server, a `$derived` keeps the value of its first read, and
	// the parts read it in markup order. Thus the values of the root come from its own props, which
	// are complete before the first part starts. Only a mark with data or channels of its own, or a
	// stack, adds values through its registration.
	const rootValues = $derived.by(() => {
		const xs: ChartValue[] = [];
		const ys: ChartValue[] = [];
		if (x && y) {
			data.forEach((row, index) => {
				const xv = read(x, row, index);
				const yv = read(y, row, index);
				if (!isValue(xv) || !isValue(yv)) return;
				xs.push(xv);
				ys.push(yv);
			});
		}
		return { xs, ys };
	});
	const extents = $derived(
		[...marks.all.values(), ...rules.all.keys()].flatMap((m) => (m.extent ? [m.extent()] : []))
	);
	// Without values from the marks, the values are the array of the root itself: a mark that
	// starts after the axes, and adds no value, must not make the scales and the ticks again.
	const all = (values: ChartValue[], more: ChartValue[]) =>
		more.length ? [...values, ...more] : values;
	const rawX = $derived(
		all(
			rootValues.xs,
			extents.flatMap((e) => e.x ?? [])
		)
	);
	const rawY = $derived(
		all(
			rootValues.ys,
			extents.flatMap((e) => e.y ?? [])
		)
	);

	/** The categories of a channel, in the order of their first appearance, with their indexes. */
	function categoriesOf(values: ChartValue[]) {
		const names = [...new Set(values.filter((v): v is string => typeof v === 'string'))];
		return { names, index: new Map(names.map((name, i) => [name, i])) };
	}
	const xCategories = $derived(categoriesOf(rawX));
	const yCategories = $derived(categoriesOf(rawY));

	// A value as a number: a date is its time, and a category is its index. Only a category reads
	// the categories: a mark calls these for each point, and a number must cost no signal read.
	const toX = (value: ChartValue) =>
		typeof value === 'string' ? (xCategories.index.get(value) ?? NaN) : +value;
	const toY = (value: ChartValue) =>
		typeof value === 'string' ? (yCategories.index.get(value) ?? NaN) : +value;
	const xValues = $derived(rawX.map(toX));
	const yValues = $derived(rawY.map(toY));

	/** About one tick for each 80 pixels of a horizontal axis, and each 40 of a vertical one. */
	function tickCount(range: readonly [number, number], spacing: number) {
		return Math.max(2, Math.round(Math.abs(range[1] - range[0]) / spacing));
	}

	function makeScale(
		options: ScaleOptions | undefined,
		values: number[],
		range: [number, number],
		count: number,
		categories: readonly string[],
		defaults: { nice: boolean; zero: boolean }
	): Scale {
		const type = options?.type ?? scaleLinear;
		const given = options?.domain;
		let domain: [number, number] = given
			? [+given[0], +given[1]]
			: values.length
				? [Math.min(...values), Math.max(...values)]
				: [0, 1];
		if (!given && (options?.zero ?? defaults.zero)) {
			domain = [Math.min(domain[0], 0), Math.max(domain[1], 0)];
		}
		const settings = { categories, padding: options?.padding };
		const scale = type(domain, range, settings);
		return (options?.nice ?? defaults.nice) ? type(scale.nice(count), range, settings) : scale;
	}

	// Categories on one axis make a bar chart likely, thus the other axis starts at zero. A vertical
	// axis of categories goes from the top down, in the order of reading.
	const yCategorical = $derived(yCategories.names.length > 0);
	const xRange = $derived<[number, number]>([margin.left, width - margin.right]);
	const yRange = $derived<[number, number]>(
		yCategorical ? [margin.top, height - margin.bottom] : [height - margin.bottom, margin.top]
	);
	const xCount = $derived(tickCount(xRange, 80));
	const yCount = $derived(tickCount(yRange, 40));
	const xScale = $derived(
		makeScale(xScaleOptions, xValues, xRange, xCount, xCategories.names, {
			nice: yCategorical,
			zero: yCategorical
		})
	);
	const yScale = $derived(
		makeScale(yScaleOptions, yValues, yRange, yCount, yCategories.names, {
			nice: !yCategorical,
			zero: !yCategorical
		})
	);

	$effect(() => {
		if (!dev) return;
		for (const [axis, raw, scale] of [
			['x', rawX[0], xScale],
			['y', rawY[0], yScale]
		] as const) {
			if (raw instanceof Date && scale.kind !== 'time') {
				console.warn(
					`Chart.Root: the ${axis} values are dates, but the ${axis} scale is not a time scale. Import \`scaleTime\` from "@human-kit/ui/chart/scales/time" and give \`${axis}Scale={{ type: scaleTime }}\`.`
				);
			}
			if (typeof raw === 'string' && scale.kind !== 'band') {
				console.warn(
					`Chart.Root: the ${axis} values are categories, but the ${axis} scale is not a band scale. Import \`scaleBand\` from "@human-kit/ui/chart/scales/band" and give \`${axis}Scale={{ type: scaleBand }}\`.`
				);
			}
		}
	});

	function valueFormatter(
		scale: Scale,
		values: number[],
		categories: readonly string[],
		format: ValueFormat | undefined
	) {
		if (typeof format === 'function') {
			return (value: number) =>
				format(
					scale.kind === 'time'
						? new Date(value)
						: scale.kind === 'band'
							? categories[value]
							: value
				);
		}
		return scale.valueFormat(values, locale, format);
	}

	/**
	 * Keeps the value of `make` while `inputs` are the same. The range of a scale has no part in
	 * the format of its values: a change of the margins or of the width keeps the function, thus
	 * the names of the points are not written again.
	 */
	function kept<V>() {
		let last: unknown[] = [];
		let value: V;
		return (inputs: unknown[], make: () => V) =>
			inputs.some((input, i) => input !== last[i]) ? ((last = inputs), (value = make())) : value;
	}
	const formatInputs = (
		scale: Scale,
		options: ScaleOptions | undefined,
		values: number[],
		categories: readonly string[],
		format: ValueFormat | undefined
	) => [scale.kind, ...scale.domain, options?.type, values, categories, format, locale];
	const [keptX, keptY] = [kept<(value: number) => string>(), kept<(value: number) => string>()];
	const xValueFormat = $derived(
		keptX(formatInputs(xScale, xScaleOptions, xValues, xCategories.names, xFormat), () =>
			valueFormatter(xScale, xValues, xCategories.names, xFormat)
		)
	);
	const yValueFormat = $derived(
		keptY(formatInputs(yScale, yScaleOptions, yValues, yCategories.names, yFormat), () =>
			valueFormatter(yScale, yValues, yCategories.names, yFormat)
		)
	);

	function makeTicks(
		scale: Scale,
		count: number,
		bandSpacing: number,
		format: ValueFormat | undefined,
		full: (value: number) => string
	): ChartTick[] {
		// A format from the consumer is also the format of the ticks.
		const label = format ? full : scale.tickFormat(count, locale);
		// A category is a name, not a step on a line: show each one while it has room. Across a
		// vertical axis a name needs one line of text; along a horizontal one it needs its width.
		if (scale.kind === 'band') count = tickCount(scale.range, bandSpacing);
		return scale
			.ticks(count)
			.map((value) => ({ value, position: scale(value), label: label(value) }));
	}

	const xTicks = $derived(makeTicks(xScale, xCount, 32, xFormat, xValueFormat));
	const yTicks = $derived(makeTicks(yScale, yCount, 16, yFormat, yValueFormat));

	/** A value as text, after the label of its channel when there is one. */
	const labelled = (label: string | undefined, text: string) => (label ? `${label} ${text}` : text);

	/**
	 * The accessible name of a point: the category or the x value first, then the series and the
	 * value. On a mark of single points, the series comes first, and then the two values.
	 */
	function pointLabel(point: ChartPoint, mark: ChartMark | undefined) {
		const xText = labelled(xLabel, xValueFormat(toX(point.x)));
		const yText = labelled(yLabel, yValueFormat(toY(point.y)));
		const horizontal = mark?.horizontal?.() ?? false;
		const parts = [horizontal ? yText : xText, horizontal ? xText : yText];
		parts.splice(mark?.list ? 0 : 1, 0, point.series);
		// The share of a slice and the texts of the rules come last. An empty text adds nothing.
		return [
			...parts,
			mark?.share?.(point),
			...[...rules.all.keys()].map((rule) => rule.note(point))
		]
			.filter(Boolean)
			.join(', ');
	}

	// The point that has the tab stop. Without a valid one, the first point has it.
	let activeId: string | null = $state(null);
	const tabStopId = $derived.by(() => {
		if (positionOf(activeId)) return activeId;
		const first = entries[0];
		return first ? pointId(first.mark, first.series, 0) : null;
	});
	let focusedId: string | null = $state(null);
	let focusVisible = $state(false);
	let plotElement: SVGSVGElement | null = $state(null);

	function locate(id: string | null) {
		const position = positionOf(id);
		return position ? { entry: entries[position.series], index: position.index } : null;
	}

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
		return (
			!!keptSelected.value &&
			keptSelected.value.key === point.key &&
			keptSelected.value.series === point.series
		);
	}

	function targetId(event: Event) {
		const id = (event.target as Element | null)?.id;
		return positionOf(id) ? id! : null;
	}

	/**
	 * The id of the point nearest to a position on the screen, within 40 pixels. A point can be
	 * small, thus a pointer or a finger near it is enough. A bar is a point with an area: the
	 * distance goes to its edge, thus all of the bar is under the pointer, not only its end.
	 */
	function nearest(clientX: number, clientY: number): string | null {
		if (!plotElement) return null;
		const box = plotElement.getBoundingClientRect();
		const [px, py] = [clientX - box.left, clientY - box.top];
		let best: string | null = null;
		let distance = 40 * 40;
		for (const entry of entries) {
			const mark = marks.all.get(entry.mark);
			if (!mark) continue;
			// A mark with many points gives all of their places at once: a move of the pointer
			// reads each point, and a call and an array for each one is the cost of the move.
			const places = mark.places?.(entry.series);
			for (let index = 0; index < entry.points.length; index++) {
				let d: number;
				if (places) d = (places.x[index] - px) ** 2 + (places.y[index] - py) ** 2;
				else if (mark.distance) d = mark.distance(entry.series, index, px, py);
				else {
					const anchor = mark.anchor(entry.series, index);
					d = (anchor[0] - px) ** 2 + (anchor[1] - py) ** 2;
				}
				if (d < distance) [best, distance] = [pointId(entry.mark, entry.series, index), d];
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

	// A mark keeps the element of a point by its key, but the id of a point is its place. Thus
	// after a data update, the root finds the element of the tab stop again and reads its new id.
	// A move of the focused element moves the focus to the body, thus the root gives it back. When
	// the element is not in the data, the tab stop goes to the same place, or to the first point.
	let tab: Element | null = null;
	let hadFocus = false;
	// The row of the tab stop and its mark, as the last move of the focus left them.
	let stop: { mark: string; point: ChartPoint } | null = null;
	$effect.pre(() => {
		void entries;
		untrack(() => {
			tab = activeId ? document.getElementById(activeId) : null;
			hadFocus = !!focusedId;
			// A mark that makes elements only for the points in use reads the tab stop to choose
			// them. Thus the tab stop goes to the new place of its row before the marks update.
			if (!stop) return;
			const { mark, point } = stop;
			for (const entry of entries) {
				if (entry.mark !== mark || entry.points[0].series !== point.series) continue;
				const index = entry.points.findIndex((p) => p.key === point.key);
				if (index < 0) return;
				activeId = pointId(mark, entry.series, index);
				if (focusedId) focusedId = activeId;
			}
		});
	});
	/** Moves the tab stop to the point with the id. */
	function activate(id: string) {
		activeId = id;
		const found = locate(id);
		stop = found && { mark: found.entry.mark, point: found.entry.points[found.index] };
	}
	$effect(() => {
		void entries;
		const element = tab && (document.getElementById(tab.id) ?? document.getElementById(tabStopId!));
		tab = null;
		if (!element) return;
		activate(element.id);
		if (hadFocus) {
			focusedId = element.id;
			keptFocused.value = pointAt(element.id) as ChartPoint<T> | null;
			(element as HTMLElement).focus();
		}
	});

	$effect(() => {
		if (!focusedId) return;
		const id = focusedId;
		return onModalityChange(() => {
			focusVisible = isFocusVisible(document.getElementById(id));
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

	const plotHandlers: ChartContext['plotHandlers'] = {
		onkeydown(event) {
			const id = targetId(event);
			if (!id) return;
			if (event.key === 'Enter' || event.key === ' ') {
				event.preventDefault();
				select(id);
				return;
			}
			const position = positionOf(id)!;
			const { horizontal, share } = entries[position.series];
			const key = event.key;
			const vertical = key === 'ArrowDown' || key === 'ArrowUp';
			const next = move(
				places,
				position,
				(share ? vertical : horizontal) ? (TURN[key] ?? key) : key
			);
			if (!next) return;
			event.preventDefault();
			const entry = entries[next.series];
			const nextId = pointId(entry.mark, entry.series, next.index);
			activeId = nextId;
			// A hidden point gets its element when it gets the tab stop: make it before the focus.
			if (!document.getElementById(nextId)) flushSync();
			document.getElementById(nextId)?.focus();
		},
		onfocusin(event) {
			const id = targetId(event);
			if (!id) return;
			activate(id);
			focusedId = id;
			focusVisible = isFocusVisible(event.target as Element);
			keptFocused.value = pointAt(id) as ChartPoint<T> | null;
		},
		onfocusout(event) {
			// A move to another point keeps the state, and focusin changes it. A move to another
			// element, in the plot or out of it, clears the state.
			if (positionOf((event.relatedTarget as Element | null)?.id)) return;
			focusedId = null;
			focusVisible = false;
			keptFocused.value = null;
		},
		onclick(event) {
			const id = targetId(event) ?? nearest(event.clientX, event.clientY);
			if (id) select(id);
		}
	};

	let titleId: string | null = $state(null);
	// A name from the root wins over the title, as `aria-label` wins over `aria-labelledby`.
	const labels = $derived({
		'aria-label': ariaLabel,
		'aria-labelledby': ariaLabel ? undefined : (ariaLabelledBy ?? titleId ?? undefined),
		// The description of each rule comes after the description from the consumer.
		'aria-describedby':
			[ariaDescribedBy, ...ruleList().map((rule) => rule.id)].join(' ').trim() || undefined
	});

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
		get settled() {
			return settled;
		},
		get height() {
			return height;
		},
		get margin() {
			return margin;
		},
		get xScale() {
			return xScale;
		},
		get yScale() {
			return yScale;
		},
		get xTicks() {
			return xTicks;
		},
		get yTicks() {
			return yTicks;
		},
		reserve(needs) {
			const id = `a${reserveCount++}`;
			reserved.set(id, needs);
			// A mark that is already made does not wait: to remove it would cost more.
			if (!started && !markCount && generatedId[0] === 'c') settled = false;
			// The needs seen in the current pass of updates, and whether they went in a circle. A
			// pass is all of the updates before the next microtask: a flush of effects.
			let seen: Partial<ChartMargin>[] | null = null;
			let circled = false;
			let measuredAt: number | undefined;
			return {
				update(next) {
					const last = reserved.all.get(id);
					// A change below one pixel does not count: it stops a loop of measures.
					if (last && sameNeeds(last, next)) return;
					if (!seen) {
						seen = last ? [last] : [];
						queueMicrotask(() => {
							seen = null;
							circled = false;
						});
					}
					// The margin changes the ticks, and the ticks change the labels to measure. When a
					// measure comes back to a value of this pass, the needs flip between two layouts
					// and never settle. Then the larger need of each side stays, and in the rest of the
					// pass a need only grows: the labels fit in both layouts, and the loop ends.
					if (!circled && seen.some((need) => sameNeeds(need, next))) circled = true;
					seen.push(next);
					if (circled && last) {
						const grown: Partial<ChartMargin> = {};
						for (const side of SIDES) grown[side] = Math.max(last[side] ?? 0, next[side] ?? 0);
						if (!sameNeeds(last, grown)) reserved.set(id, grown);
						return;
					}
					reserved.set(id, next);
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
			return locale;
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
			return entries;
		},
		pointId,
		pointAt,
		locate,
		anchor: (mark, s, index) => marks.all.get(mark)?.anchor(s, index) ?? null,
		nearest,
		formatX: (value) => xValueFormat(value),
		formatY: (value) => yValueFormat(value),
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
			// Each value is a derived of its own. A move of the focus changes the state of the root,
			// and each point compares it again, but only the two points whose values change update
			// their element. The name, with its number formats, is not made again.
			const label = $derived(pointLabel(point, marks.all.get(mark)));
			const tabindex = $derived(id === tabStopId ? 0 : -1);
			const focus = $derived(id === focusedId ? (focusVisible ? 2 : 1) : 0);
			const current = $derived(isSelected(point) ? 'true' : undefined);
			return {
				id,
				role: 'img',
				get tabindex() {
					return tabindex;
				},
				get 'aria-label'() {
					return label;
				},
				get 'aria-current'() {
					return current;
				},
				get 'data-focused'() {
					return focus ? 'true' : undefined;
				},
				get 'data-focus-visible'() {
					return focus > 1 ? 'true' : undefined;
				},
				get 'data-selected'() {
					return current;
				}
			};
		},
		get labels() {
			return labels;
		},
		plotHandlers
	};

	setChartContext(ctx);

	// Without a selected point, a key and a series that no point has.
	const none = {};
	setChartPointState({
		get tabStop() {
			return tabStopId;
		},
		get focusedId() {
			return focusedId;
		},
		get visibleId() {
			return focusVisible ? focusedId : null;
		},
		get selected() {
			return keptSelected.value ?? none;
		},
		label: (mark, point) => pointLabel(point, marks.all.get(mark))
	});

	context = ctx;

	$effect(() => {
		element = rootRef;
	});
	let rootRef: HTMLElement | null = $state(null);
</script>

<figure
	bind:this={rootRef}
	bind:clientWidth={measuredWidth}
	id="chart-{instanceId}"
	class={className}
	data-chart=""
	style:position="relative"
	data-focus-within={focusedId ? 'true' : undefined}
	data-focus-visible={focusVisible ? 'true' : undefined}
	{...restProps}
>
	{@render children?.()}
</figure>

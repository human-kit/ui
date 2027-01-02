<script lang="ts" generics="T">
	import { untrack } from 'svelte';
	import Series from '#series';
	import type { Channel } from '../internal/channel.js';
	import { browser, dev } from '../../internal/environment.js';
	import { round } from '../internal/path.js';
	import { pointRenderer } from '../internal/points.svelte.js';
	import { groupRows, inDataOrder, stackKey } from '../internal/series.js';
	import { fromBase, stack } from '../internal/stack.js';
	import {
		useChartContext,
		type ChartPoint,
		type ChartSeries,
		type ChartValue
	} from '../root/context.js';
	import type { ChartBarProps } from '../types.js';

	let {
		data,
		x,
		y,
		series,
		key,
		name,
		layout = 'grouped',
		groupPadding = 0.1,
		radius = 0,
		labels = false,
		class: className = ''
	}: ChartBarProps<T> = $props();

	const ctx = useChartContext('Chart.Bar');

	const groups = $derived(
		groupRows(
			(data ?? ctx.data) as readonly T[],
			(x ?? ctx.x) as Channel<T, ChartValue> | undefined,
			(y ?? ctx.y) as Channel<T, ChartValue> | undefined,
			(series ?? ctx.series) as Channel<T, string> | undefined,
			name,
			(key ?? ctx.key) as Channel<T, ChartValue> | undefined
		)
	);

	// Categories on the y axis make horizontal bars: the bars grow along x. The data decides, not
	// the scale, thus the server knows it before the scales exist.
	const horizontal = $derived(typeof groups[0]?.points[0]?.y === 'string');
	// A loop over the bars gives `flat`, thus it reads `horizontal` once and not once for each bar.
	const category = (p: ChartPoint<T>, flat = horizontal) => (flat ? p.y : p.x);
	const value = (p: ChartPoint<T>, flat = horizontal) => +(flat ? p.x : p.y);

	// The start and the end of each bar, in data values.
	const spans = $derived.by(() => {
		const flat = horizontal;
		return layout === 'stacked'
			? stack(
					groups.map((s) =>
						s.points.map((p) => ({ key: stackKey(category(p, flat)), y: value(p, flat) }))
					),
					!flat
				)
			: groups.map((s) => s.points.map((p) => fromBase(flat ? p.x : p.y)));
	});

	// The domains must include the ends of a stack, and the data of a mark with its own data.
	const own = $derived(data !== undefined || x !== undefined || y !== undefined);
	const registration = ctx.register({
		read: () => groups as ChartSeries[],
		extent() {
			const categories = own ? inDataOrder(groups).map((p) => category(p)) : undefined;
			const values = layout === 'stacked' || own ? spans.flat(2).filter(isFinite) : undefined;
			return horizontal ? { x: values, y: categories } : { x: categories, y: values };
		},
		// The tooltip points at the middle of the end of the bar.
		anchor(si, i) {
			const box = bars[si][i].box;
			const positive = value(groups[si].points[i]) >= 0;
			return horizontal
				? [positive ? box.x + box.width : box.x, box.y + box.height / 2]
				: [box.x + box.width / 2, positive ? box.y : box.y + box.height];
		},
		// The distance to the edge of the bar: 0 in the bar.
		distance(si, i, px, py) {
			const box = bars[si][i].box;
			const dx = Math.max(box.x - px, 0, px - box.x - box.width);
			const dy = Math.max(box.y - py, 0, py - box.y - box.height);
			return dx * dx + dy * dy;
		},
		horizontal: () => horizontal,
		row: 'bar'
	});
	$effect(() => registration.unregister);
	// In a chart that starts in the browser, the series wait for the margins to settle.
	const drawn = $derived(ctx.settled ? groups : []);

	const bandScale = $derived(horizontal ? ctx.yScale : ctx.xScale);
	const valueScale = $derived(horizontal ? ctx.xScale : ctx.yScale);

	// The warning is for development: a build for production has no effect for it.
	if (dev) {
		$effect(() => {
			if (groups.length && bandScale.bandwidth === 0) {
				const axis = horizontal ? 'y' : 'x';
				console.warn(
					`Chart.Bar: the ${axis} scale has no bands. Import \`scaleBand\` from "@human-kit/ui/chart/scales/band" and give \`${axis}Scale={{ type: scaleBand }}\`.`
				);
			}
		});
	}

	// The rounded end and the value label are for the end of a bar. In a stack, only the last bar
	// has that end, thus a stack keeps square bars and no labels.
	const ends = $derived(layout === 'grouped');
	const rounded = $derived(ends && radius > 0);
	const labelled = $derived(ends && !!labels);

	/** The text of the label of a point, or an empty string for no label. */
	function labelText(p: ChartPoint<T>, box: Box) {
		// On a server, a bar can have no place yet: see `env/series.svelte`.
		if (!browser && isNaN(box.x + box.y)) return '';
		if (typeof labels === 'function') return labels(p);
		return horizontal ? ctx.formatX(value(p)) : ctx.formatY(value(p));
	}

	// The labels go after the end of the bar, out of the bar: the text keeps the color of the
	// text, and a short bar does not cut it.
	const LABEL_GAP = 4;
	let labelsGroup: SVGGElement;
	// The width of each label, from the last measure. Until then, a label goes out of its bar.
	let labelWidths = $state.raw<Record<string, number>>({});

	/**
	 * The place of the label of a horizontal bar. A label goes after the end of its bar. The label
	 * of a negative bar goes on the other side of zero when there is no room before the bar.
	 */
	function horizontalLabel(box: Box, negative: boolean, key: string) {
		if (!negative) return { x: box.x + box.width + LABEL_GAP, anchor: 'start' };
		const room = box.x - Math.min(...valueScale.range);
		if (room >= (labelWidths[key] ?? 0) + LABEL_GAP) {
			return { x: box.x - LABEL_GAP, anchor: 'end' };
		}
		return { x: box.x + box.width + LABEL_GAP, anchor: 'start' };
	}

	function labelPlace(si: number, i: number) {
		const { box, negative } = bars[si][i];
		if (horizontal) {
			const { x, anchor } = horizontalLabel(box, negative, `${si}-${i}`);
			return { x, y: box.y + box.height / 2, dy: '0.32em', 'text-anchor': anchor };
		}
		return negative
			? {
					x: box.x + box.width / 2,
					y: box.y + box.height + LABEL_GAP,
					dy: '0.71em',
					'text-anchor': 'middle'
				}
			: { x: box.x + box.width / 2, y: box.y - LABEL_GAP, dy: '0', 'text-anchor': 'middle' };
	}

	// The labels ask for the space that they need after the plot, as an axis does for its ticks.
	const reservation = untrack(() =>
		ctx.reserve(labelled ? (horizontal ? { right: 48 } : { top: 16 }) : {})
	);
	$effect(() => reservation.unregister);

	$effect(() => {
		// The labels can come and go after the mount.
		if (!labelled) return reservation.update({});
		// Measure again after each change of the bars and of the scales. Before the bars are drawn,
		// there is no label to measure.
		void [spans, ctx.xScale, ctx.yScale];
		if (!drawn.length || ctx.fluid) return;
		const widths: Record<string, number> = {};
		for (const text of labelsGroup.querySelectorAll<SVGTextElement>('text')) {
			widths[text.dataset.key ?? ''] = text.getComputedTextLength();
		}
		// A label without a width from before has no difference: the comparison is then `false`.
		if (Object.keys(widths).some((key) => !(Math.abs(labelWidths[key] - widths[key]) < 1))) {
			labelWidths = widths;
		}
		const box = labelsGroup.getBBox();
		const [x0, x1] = [Math.min(...ctx.xScale.range), Math.max(...ctx.xScale.range)];
		const [y0, y1] = [Math.min(...ctx.yScale.range), Math.max(...ctx.yScale.range)];
		reservation.update({
			left: x0 - box.x,
			right: box.x + box.width - x1,
			top: y0 - box.y,
			bottom: box.y + box.height - y1
		});
	});

	type Box = { x: number; y: number; width: number; height: number };

	/**
	 * The outline of a bar with round corners at its end: at the right of a positive horizontal
	 * bar, at the top of a positive vertical bar. The corners at zero stay square, thus the bar
	 * stands on its baseline. The radius is not more than half of the width of the bar.
	 */
	function barPath({ x, y, width: w, height: h }: Box, p: ChartPoint<T>) {
		const negative = value(p) < 0;
		const r = round(Math.min(radius, horizontal ? h / 2 : w / 2, horizontal ? w : h));
		if (r <= 0) return `M${x},${y}h${w}v${h}h${-w}Z`;
		const arc = (sweep: number, dx: number, dy: number) => `a${r},${r} 0 0 ${sweep} ${dx},${dy}`;
		if (horizontal && !negative) {
			return `M${x},${y}h${w - r}${arc(1, r, r)}v${h - 2 * r}${arc(1, -r, r)}h${r - w}Z`;
		}
		if (horizontal) {
			return `M${x + w},${y}h${r - w}${arc(0, -r, r)}v${h - 2 * r}${arc(0, r, r)}h${w - r}Z`;
		}
		if (!negative) {
			return `M${x},${y + h}v${r - h}${arc(1, r, -r)}h${w - 2 * r}${arc(1, r, r)}v${h - r}Z`;
		}
		return `M${x},${y}v${h - r}${arc(0, r, r)}h${w - 2 * r}${arc(0, r, -r)}v${r - h}Z`;
	}

	// The box of each bar in the plot, made in one pass for each series.
	const bars = $derived.by(() => {
		// The scales and the settings are read once here, not once for each bar.
		const [flat, bands, scale, all] = [horizontal, bandScale, valueScale, spans];
		const band = bands.bandwidth;
		const slots = layout === 'grouped' && groups.length > 1 ? groups.length : 0;
		const slot = band / (slots || 1);
		const size = slots ? slot * (1 - groupPadding) : band;
		const [d0, d1] = scale.domain;
		// The value on the value scale nearest to `v`: a bar does not go out of the plot.
		const at = (v: number) => scale(Math.min(Math.max(v, Math.min(d0, d1)), Math.max(d0, d1)));
		const to = flat ? ctx.toY : ctx.toX;
		return groups.map((s, si) =>
			s.points.map((p, i) => {
				let start = bands(to(category(p, flat))) - band / 2;
				if (slots) start += si * slot + (slot - size) / 2;
				const [a, b] = [at(all[si][i][0]), at(all[si][i][1])];
				const across = { start: round(start), size: round(Math.max(0, size)) };
				const along = { start: round(Math.min(a, b)), size: round(Math.abs(b - a)) };
				const box: Box = flat
					? { x: along.start, y: across.start, width: along.size, height: across.size }
					: { x: across.start, y: along.start, width: across.size, height: along.size };
				return { box, negative: value(p, flat) < 0 };
			})
		);
	});

	const points = pointRenderer(
		ctx,
		registration.id,
		() => groups as ChartSeries[],
		(si) => {
			const all = bars[si];
			const paths = rounded && all.map(({ box }, i) => barPath(box, groups[si].points[i]));
			return {
				tag: paths ? 'path' : 'rect',
				shape: (i) => ({
					...(paths ? { d: paths[i] } : all[i].box),
					'data-bar': '',
					'data-negative': all[i].negative ? 'true' : undefined
				})
			};
		}
	);
</script>

<g
	class={className}
	data-mark="bar"
	data-layout={layout}
	data-orientation={horizontal ? 'horizontal' : 'vertical'}
>
	{#each drawn as s, si (s.name)}
		<Series name={s.name} index={si} {points} />
	{/each}
	{#if labelled}
		<!-- The names of the bars already say their values: the labels are for the eye only. -->
		<g
			{@attach (node: SVGGElement) => {
				labelsGroup = node;
			}}
			aria-hidden="true"
			data-bar-labels=""
			direction="ltr"
			fill="currentColor"
		>
			{#each drawn as s, si (s.name)}
				{#each s.points as p, i (i)}
					{@const text = labelText(p, bars[si][i].box)}
					{#if text}
						{@const at = labelPlace(si, i)}
						<text
							{...at}
							style:transform-origin={ctx.origin(at.x, at.y)}
							data-key="{si}-{i}"
							data-bar-label=""
						>
							{text}
						</text>
					{/if}
				{/each}
			{/each}
		</g>
	{/if}
</g>

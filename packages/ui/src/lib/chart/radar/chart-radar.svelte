<script lang="ts" generics="T">
	import { untrack } from 'svelte';
	import { polar } from '../internal/arc.js';
	import type { Channel } from '../internal/channel.js';
	import { circlePath, fraction, namedCircle, plotCircle } from '../internal/circle.js';
	import { createLabelWidths } from '../internal/label-size.svelte.js';
	import { round, placed } from '../internal/path.js';
	import { point } from '../internal/point.svelte';
	import { groupRows, inDataOrder, withMissing } from '../internal/series.js';
	import {
		getChartPoints,
		useChartContext,
		type ChartPoint,
		type ChartSeries,
		type ChartValue
	} from '../root/context.js';
	import type { ChartRadarProps } from '../types.js';

	let {
		data,
		x,
		y,
		series,
		key,
		name,
		r = 3,
		grid = true,
		labels = true,
		class: className = ''
	}: ChartRadarProps<T> = $props();

	const ctx = useChartContext('Chart.Radar');
	const pointState = getChartPoints();

	// The domains come from these points, thus they do not read a scale.
	const rows = $derived(
		groupRows(
			(data ?? ctx.data) as readonly T[],
			(x ?? ctx.x) as Channel<T, ChartValue> | undefined,
			(y ?? ctx.y) as Channel<T, ChartValue> | undefined,
			(series ?? ctx.series) as Channel<T, string> | undefined,
			name,
			(key ?? ctx.key) as Channel<T, ChartValue> | undefined
		)
	);
	// The points of a series in the order of the categories, thus the arrows go around the circle.
	const groups = $derived(
		withMissing(
			rows.map((s) => ({
				...s,
				points: [...s.points].sort((a, b) => ctx.toX(a.x) - ctx.toX(b.x))
			})),
			rows
		)
	);

	// The categories come from the band scale of x, and the radius from the domain of y.
	const axes = $derived(ctx.xScale.kind === 'band' ? ctx.xScale.ticks() : []);
	const angle = (index: number) => (2 * Math.PI * index) / Math.max(axes.length, 1);
	let labelsGroup: SVGGElement | null = $state(null);
	const labelWidths = createLabelWidths(
		() => labelsGroup,
		() => (labels ? axes.map((index) => ctx.formatX(index)) : [])
	);
	// A long name takes room from the circle.
	const circle = $derived(
		namedCircle(plotCircle(ctx, labels ? 28 : 0), ctx.width, 10, axes.map(angle), labelWidths())
	);
	const at = (index: number, value: number) =>
		polar(circle.r * fraction(ctx.yScale.domain, value), angle(index));

	const layouts = $derived(groups.map((s) => s.points.map((p) => at(ctx.toX(p.x), ctx.toY(p.y)))));

	// A mark with data or channels of its own adds its values to the domains.
	const own = untrack(() => data !== undefined || x !== undefined || y !== undefined);
	const registration = ctx.register({
		read: () => groups as ChartSeries[],
		extent: own
			? () => ({
					x: inDataOrder(rows).map((p) => p.x),
					y: inDataOrder(rows).map((p) => p.y)
				})
			: undefined,
		anchor(si, i) {
			const [px, py] = layouts[si][i];
			return [circle.cx + px, circle.cy + py];
		}
	});
	$effect(() => registration.unregister);
	ctx.keepShape();
	const prefix = `chart-${ctx.instanceId}-${registration.id}`;

	/**
	 * The lines of a series. A line does not go over a category without a value. The shape is closed,
	 * and has a surface, only when each category has a value.
	 */
	const lines = $derived(
		groups.map((s, si) => {
			const indexes = s.points.map((p) => ctx.toX(p.x));
			const whole = axes.length > 2 && new Set(indexes).size === axes.length;
			let d = '';
			indexes.forEach((index, i) => {
				const next = i > 0 && index - indexes[i - 1] <= 1;
				d += `${next ? 'L' : 'M'}${layouts[si][i]}`;
			});
			// The last category is next to the first one.
			if (!whole && indexes.length > 1 && indexes[0] === 0 && indexes.at(-1) === axes.length - 1) {
				d += `L${layouts[si][0]}`;
			}
			return { d: whole ? `${d}Z` : d, whole };
		})
	);
	const dots = $derived(layouts.map((s) => s.map(([px, py]) => circlePath(px, py, r))));

	// The rings are polygons at round values: a value on a ring has the same place on each axis.
	// The radius is shorter than the plot, thus there are fewer rings than ticks of y.
	const rings = $derived(
		grid
			? ctx.yScale
					.ticks(Math.max(2, Math.round(circle.r / 30)))
					.map((tick) => axes.map((index) => at(index, tick).join()).join('L'))
					.map((d) => (d ? `M${d}Z` : ''))
			: []
	);
	const spokes = $derived(
		grid ? axes.map((index) => `M0,0L${polar(circle.r, angle(index))}`).join('') : ''
	);
	/** The end of a label that is next to the circle: text at the right side starts there. */
	function side(index: number) {
		const [px] = polar(100, angle(index));
		return Math.abs(px) < 1 ? 'middle' : px > 0 ? 'start' : 'end';
	}
</script>

<g class={className} data-mark="radar" transform="translate({round(circle.cx)},{round(circle.cy)})">
	{#each groups as s, si (s.name)}
		<g role="group" aria-label={s.name || undefined} data-series={s.name || undefined}>
			<path
				d={placed(lines[si].d)}
				fill={lines[si].whole ? 'currentColor' : 'none'}
				stroke="currentColor"
				aria-hidden="true"
				data-radar-line=""
			/>
			<g fill="currentColor">
				{#each s.points as p, i (p.key)}
					{@render point(
						pointState,
						`${prefix}-${si}-${i}`,
						p as ChartPoint,
						pointState.label(registration.id, p as ChartPoint),
						dots[si][i]
					)}
				{/each}
			</g>
		</g>
	{/each}
	<!-- The names of the points already have the categories and the values. -->
	{#if grid}
		<g aria-hidden="true" data-radar-grid="" fill="none" stroke="currentColor">
			{#each rings as d, i (i)}<path {d} data-ring="" />{/each}
			<path d={spokes} data-spokes="" />
		</g>
	{/if}
	{#if labels}
		<g
			bind:this={labelsGroup}
			aria-hidden="true"
			data-radar-labels=""
			direction="ltr"
			fill="currentColor"
		>
			{#each axes as index (index)}
				{@const [lx, ly] = polar(circle.r + 10, angle(index))}
				<text
					x={lx}
					y={ly}
					style:transform-origin={ctx.origin(lx, ly)}
					dy="0.32em"
					text-anchor={side(index)}
					visibility={circle.fits[index] ? undefined : 'hidden'}
				>
					{ctx.formatX(index)}
				</text>
			{/each}
		</g>
	{/if}
</g>

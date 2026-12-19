<script lang="ts" generics="T">
	import { untrack } from 'svelte';
	import type { Channel } from '../internal/channel.js';
	import { shownPoints, type ShownPoints } from '../internal/lazy.js';
	import { groupRows, stackKey } from '../internal/series.js';
	import { layout, layoutAreaPath, layoutPath } from '../internal/path.js';
	import { stack } from '../internal/stack.js';
	import {
		getChartPointState,
		useChartContext,
		type ChartPoint,
		type ChartSeries,
		type ChartValue
	} from '../root/context.js';
	import type { ChartAreaProps } from '../types.js';

	let {
		data,
		x,
		y,
		series,
		key,
		name,
		stacked = false,
		r = 0,
		focusRadius = 4,
		class: className = ''
	}: ChartAreaProps<T> = $props();

	const ctx = useChartContext('Chart.Area');
	const pointState = getChartPointState();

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

	// The bottom and the top of the area at each point, in data values.
	const spans = $derived(
		stacked
			? stack(
					groups.map((s) => s.points.map((p) => ({ key: stackKey(p.x), y: +p.y }))),
					true
				)
			: groups.map((s) => s.points.map((p): [number, number] => [0, +p.y]))
	);

	/** The top (`end` 1) or the bottom (`end` 0) of each series in the plot, in one pass. */
	function edge(end: 0 | 1) {
		// The scales and the spans are read once, not once for each point.
		const { xScale, yScale } = ctx;
		const [a, b] = yScale.domain;
		const [low, high, all] = [Math.min(a, b), Math.max(a, b), spans];
		return groups.map((s, si) =>
			layout(s.points.length, (i) => [
				xScale(ctx.toX(s.points[i].x)),
				// The value on the y scale nearest to the span: an area does not go below the plot.
				yScale(Math.min(Math.max(all[si][i][end], low), high))
			])
		);
	}
	const tops = $derived(edge(1));
	const bottoms = $derived(edge(0));
	// The radius of the point that has the focus.
	const focusR = $derived(Math.max(r, focusRadius));

	const own = untrack(() => data !== undefined || x !== undefined || y !== undefined);
	const registration = ctx.register({
		read: () => groups as ChartSeries[],
		extent: () => ({
			x: own ? groups.flatMap((s) => s.points.map((p) => p.x)) : undefined,
			y: stacked || own ? spans.flat(2) : undefined
		}),
		places: (si) => tops[si]
	});
	$effect(() => registration.unregister);
	const prefix = `chart-${ctx.instanceId}-${registration.id}`;
	// In a chart that starts in the browser, the series wait for the margins to settle.
	const drawn = $derived(ctx.settled ? groups : []);
	const memo: ShownPoints = new Map();
</script>

<g class={className} data-mark="area" data-stacked={stacked ? 'true' : undefined}>
	{#each drawn as s, si (s.name)}
		<!-- A long series with hidden points has an element only for the points in use. -->
		{@const shown = shownPoints(pointState, prefix, si, s as ChartSeries, r, memo)}
		<g role="group" aria-label={s.name || undefined} data-series={s.name || undefined}>
			<path
				d={layoutAreaPath(tops[si], bottoms[si], s.breaks)}
				fill="currentColor"
				aria-hidden="true"
				data-area=""
			/>
			<path
				d={layoutPath(tops[si], s.breaks)}
				fill="none"
				stroke="currentColor"
				aria-hidden="true"
				data-line=""
			/>
			{#each shown as i (s.points[i].key)}
				<!-- A point is hidden by default, and it grows when it has the focus. -->
				<!-- The points are a roving tab stop: one has 0, the rest -1. -->
				<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
				<circle
					cx={tops[si].rx[i]}
					cy={tops[si].ry[i]}
					r={pointState.focusedId === `${prefix}-${si}-${i}` ? focusR : r}
					fill="currentColor"
					data-point=""
					id="{prefix}-{si}-{i}"
					role="img"
					tabindex={pointState.tabStop === `${prefix}-${si}-${i}` ? 0 : -1}
					aria-label={pointState.label(registration.id, s.points[i] as ChartPoint)}
					aria-current={pointState.selected.key === s.points[i].key &&
					pointState.selected.series === s.name
						? 'true'
						: undefined}
					data-focused={pointState.focusedId === `${prefix}-${si}-${i}` ? 'true' : undefined}
					data-focus-visible={pointState.visibleId === `${prefix}-${si}-${i}` ? 'true' : undefined}
					data-selected={pointState.selected.key === s.points[i].key &&
					pointState.selected.series === s.name
						? 'true'
						: undefined}
				/>
			{/each}
		</g>
	{/each}
</g>

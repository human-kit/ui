<script lang="ts" generics="T">
	import { untrack } from 'svelte';
	import type { Channel } from '../internal/channel.js';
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

	// The points of the last update, by row: a row that does not change keeps its point.
	const cache = new WeakMap<object, ChartPoint<T>>();
	const groups = $derived(
		groupRows(
			(data ?? ctx.data) as readonly T[],
			(x ?? ctx.x) as Channel<T, ChartValue> | undefined,
			(y ?? ctx.y) as Channel<T, ChartValue> | undefined,
			(series ?? ctx.series) as Channel<T, string> | undefined,
			name,
			(key ?? ctx.key) as Channel<T, ChartValue> | undefined,
			cache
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

	/** The value on the y scale nearest to `value`: an area does not go below the plot. */
	function clamp(value: number) {
		const [a, b] = ctx.yScale.domain;
		return Math.min(Math.max(value, Math.min(a, b)), Math.max(a, b));
	}

	function position(si: number, i: number, end: 0 | 1): [number, number] {
		const p = groups[si].points[i];
		return [ctx.xScale(ctx.toX(p.x)), ctx.yScale(clamp(spans[si][i][end]))];
	}

	// The top and the bottom of each series in the plot, made in one pass for each series.
	const tops = $derived(groups.map((s, si) => layout(s.points.length, (i) => position(si, i, 1))));
	const bottoms = $derived(
		groups.map((s, si) => layout(s.points.length, (i) => position(si, i, 0)))
	);
	// The radius of the point that has the focus.
	const focusR = $derived(Math.max(r, focusRadius));

	const own = untrack(() => data !== undefined || x !== undefined || y !== undefined);
	const registration = ctx.register({
		read: () => groups as ChartSeries[],
		extent: () => ({
			x: own ? groups.flatMap((s) => s.points.map((p) => p.x)) : undefined,
			y: stacked || own ? spans.flat(2) : undefined
		}),
		anchor: (si, i) => [tops[si].x[i], tops[si].y[i]]
	});
	$effect(() => registration.unregister);
	const prefix = `chart-${ctx.instanceId}-${registration.id}`;
</script>

<g class={className} data-mark="area" data-stacked={stacked ? 'true' : undefined}>
	{#each groups as s, si (s.name)}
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
			{#each pointState.ready ? s.points : [] as p, i (p.key)}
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
					aria-label={pointState.label(registration.id, p as ChartPoint)}
					aria-current={pointState.selected &&
					pointState.selected.key === p.key &&
					pointState.selected.series === p.series
						? 'true'
						: undefined}
					data-focused={pointState.focusedId === `${prefix}-${si}-${i}` ? 'true' : undefined}
					data-focus-visible={pointState.focusVisible &&
					pointState.focusedId === `${prefix}-${si}-${i}`
						? 'true'
						: undefined}
					data-selected={pointState.selected &&
					pointState.selected.key === p.key &&
					pointState.selected.series === p.series
						? 'true'
						: undefined}
				/>
			{/each}
		</g>
	{/each}
</g>

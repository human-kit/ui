<script lang="ts" generics="T">
	import { untrack } from 'svelte';
	import type { Channel } from '../internal/channel.js';
	import { layout, layoutPath } from '../internal/path.js';
	import { groupRows } from '../internal/series.js';
	import {
		getChartPointState,
		useChartContext,
		type ChartPoint,
		type ChartSeries,
		type ChartValue
	} from '../root/context.js';
	import type { ChartLineProps } from '../types.js';

	let { data, x, y, series, key, name, r = 3, class: className = '' }: ChartLineProps<T> = $props();

	const ctx = useChartContext('Chart.Line');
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

	// The position of each point in the plot, made in one pass for each series. The points read
	// their place from it, thus a point has no reactive state of its own.
	const layouts = $derived(
		groups.map((s) =>
			layout(s.points.length, (i) => [
				ctx.xScale(ctx.toX(s.points[i].x)),
				ctx.yScale(ctx.toY(s.points[i].y))
			])
		)
	);

	// A mark with data or channels of its own adds its values to the domains.
	const own = untrack(() => data !== undefined || x !== undefined || y !== undefined);
	const registration = ctx.register({
		read: () => groups as ChartSeries[],
		extent: own
			? () => ({
					x: groups.flatMap((s) => s.points.map((p) => p.x)),
					y: groups.flatMap((s) => s.points.map((p) => p.y))
				})
			: undefined,
		anchor: (si, i) => [layouts[si].x[i], layouts[si].y[i]]
	});
	$effect(() => registration.unregister);
	const prefix = `chart-${ctx.instanceId}-${registration.id}`;
</script>

<g class={className} data-mark="line">
	{#each groups as s, si (s.name)}
		<g role="group" aria-label={s.name || undefined} data-series={s.name || undefined}>
			<path
				d={layoutPath(layouts[si], s.breaks)}
				fill="none"
				stroke="currentColor"
				aria-hidden="true"
				data-line=""
			/>
			{#each pointState.ready ? s.points : [] as p, i (p.key)}
				<!-- The points are a roving tab stop: one has 0, the rest -1. -->
				<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
				<circle
					cx={layouts[si].rx[i]}
					cy={layouts[si].ry[i]}
					{r}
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

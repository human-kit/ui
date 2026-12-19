<script lang="ts" generics="T">
	import { untrack } from 'svelte';
	import type { Channel } from '../internal/channel.js';
	import { shownPoints, type ShownPoints } from '../internal/lazy.js';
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

	// The position of each point in the plot, made in one pass for each series. The points read
	// their place from it, thus a point has no reactive state of its own.
	const layouts = $derived.by(() => {
		// The scales are read once, not once for each point.
		const { xScale, yScale } = ctx;
		return groups.map((s) =>
			layout(s.points.length, (i) => [
				xScale(ctx.toX(s.points[i].x)),
				yScale(ctx.toY(s.points[i].y))
			])
		);
	});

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
		places: (si) => layouts[si]
	});
	$effect(() => registration.unregister);
	const prefix = `chart-${ctx.instanceId}-${registration.id}`;
	// In a chart that starts in the browser, the series wait for the margins to settle.
	const drawn = $derived(ctx.settled ? groups : []);
	const memo: ShownPoints = new Map();
</script>

<g class={className} data-mark="line">
	{#each drawn as s, si (s.name)}
		<!-- A long series with hidden points has an element only for the points in use. -->
		{@const shown = shownPoints(pointState, prefix, si, s as ChartSeries, r, memo)}
		<g role="group" aria-label={s.name || undefined} data-series={s.name || undefined}>
			<path
				d={layoutPath(layouts[si], s.breaks)}
				fill="none"
				stroke="currentColor"
				aria-hidden="true"
				data-line=""
			/>
			{#each shown as i (s.points[i].key)}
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

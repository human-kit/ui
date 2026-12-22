<script lang="ts" generics="T">
	import { untrack } from 'svelte';
	import Series from '#series';
	import type { Channel } from '../internal/channel.js';
	import { layout, layoutPath, round } from '../internal/path.js';
	import { pointRenderer } from '../internal/points.svelte.js';
	import { groupRows } from '../internal/series.js';
	import { useChartContext, type ChartSeries, type ChartValue } from '../root/context.js';
	import type { ChartLineProps } from '../types.js';

	let { data, x, y, series, key, name, r = 3, class: className = '' }: ChartLineProps<T> = $props();

	const ctx = useChartContext('Chart.Line');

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
		anchor: (si, i) => [layouts[si].x[i], layouts[si].y[i]],
		places: (si) => layouts[si]
	});
	$effect(() => registration.unregister);
	// In a chart that starts in the browser, the series wait for the margins to settle.
	const drawn = $derived(ctx.settled ? groups : []);
	const points = pointRenderer(
		ctx,
		registration.id,
		() => groups as ChartSeries[],
		(si) => {
			const [{ x, y }, size] = [layouts[si], r];
			const d = layoutPath(layouts[si], groups[si].breaks);
			return {
				paths: [
					{ d, fill: 'none', stroke: 'currentColor', 'aria-hidden': 'true', 'data-line': '' }
				],
				tag: 'circle',
				shape: (i) => ({ cx: round(x[i]), cy: round(y[i]), r: size })
			};
		}
	);
</script>

<g class={className} data-mark="line">
	{#each drawn as s, si (s.name)}
		<Series name={s.name} index={si} {points} />
	{/each}
</g>

<script lang="ts" generics="T">
	import { untrack } from 'svelte';
	import Series from '#series';
	import type { Channel } from '../internal/channel.js';
	import { pointRenderer } from '../internal/points.svelte.js';
	import { groupRows, inDataOrder, stackKey } from '../internal/series.js';
	import { layout, layoutAreaPath, layoutPath, round } from '../internal/path.js';
	import { fromBase, stack } from '../internal/stack.js';
	import { useChartContext, type ChartSeries, type ChartValue } from '../root/context.js';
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
			: groups.map((s) => s.points.map((p) => fromBase(p.y)))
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
			x: own ? inDataOrder(groups).map((p) => p.x) : undefined,
			y: stacked || own ? spans.flat(2).filter(isFinite) : undefined
		}),
		anchor: (si, i, { x, y } = tops[si]) => [x[i], y[i]],
		row: 'rule'
	});
	$effect(() => registration.unregister);
	// In a chart that starts in the browser, the series wait for the margins to settle.
	const drawn = $derived(ctx.settled ? groups : []);
	const points = pointRenderer(
		ctx,
		registration.id,
		() => groups as ChartSeries[],
		(si) => {
			const [top, size, focusSize] = [tops[si], r, focusR];
			const { breaks } = groups[si];
			const area = layoutAreaPath(top, bottoms[si], breaks);
			const line = layoutPath(top, breaks);
			return {
				paths: [
					{ d: area, fill: 'currentColor', 'aria-hidden': 'true', 'data-area': '' },
					// prettier-ignore
					{ d: line, fill: 'none', stroke: 'currentColor', 'aria-hidden': 'true', 'data-line': '' }
				],
				tag: 'circle',
				// A point is hidden by default, and it grows when it has the focus.
				shape: (i, focused) => ({
					cx: round(top.x[i]),
					cy: round(top.y[i]),
					r: focused ? focusSize : size
				})
			};
		}
	);
</script>

<g class={className} data-mark="area" data-stacked={stacked ? 'true' : undefined}>
	{#each drawn as s, si (s.name)}
		<Series name={s.name} index={si} {points} />
	{/each}
</g>

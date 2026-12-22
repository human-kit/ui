<script lang="ts" generics="T">
	import { untrack } from 'svelte';
	import Series from '#series';
	import type { Channel } from '../internal/channel.js';
	import { layout, round } from '../internal/path.js';
	import { pointRenderer } from '../internal/points.svelte.js';
	import { groupRows } from '../internal/series.js';
	import { SYMBOLS, symbolPath } from '../internal/symbol.js';
	import { useChartContext, type ChartSeries, type ChartValue } from '../root/context.js';
	import type { ChartDotProps } from '../types.js';

	let {
		data,
		x,
		y,
		series,
		key,
		name,
		r = 4,
		symbol = 'auto',
		class: className = ''
	}: ChartDotProps<T> = $props();

	const ctx = useChartContext('Chart.Dot');

	// The dots of a series in the order of x, then of y. The keyboard, the DOM and the data table
	// all use this order, thus a user can predict the next dot.
	const groups = $derived.by(() => {
		const out = groupRows(
			(data ?? ctx.data) as readonly T[],
			(x ?? ctx.x) as Channel<T, ChartValue> | undefined,
			(y ?? ctx.y) as Channel<T, ChartValue> | undefined,
			(series ?? ctx.series) as Channel<T, string> | undefined,
			name,
			(key ?? ctx.key) as Channel<T, ChartValue> | undefined
		);
		// The numbers of the values are read once for each dot, not once for each comparison.
		const { toX, toY } = ctx;
		for (const s of out) {
			const xs = s.points.map((p) => toX(p.x));
			const ys = s.points.map((p) => toY(p.y));
			const order = s.points.map((_, i) => i);
			order.sort((a, b) => xs[a] - xs[b] || ys[a] - ys[b]);
			const points = s.points;
			s.points = order.map((i) => points[i]);
		}
		return out;
	});

	// The position of each dot in the plot, made in one pass for each series.
	const layouts = $derived.by(() => {
		// The scales are read once, not once for each dot.
		const { xScale, yScale } = ctx;
		return groups.map((s) =>
			layout(s.points.length, (i) => [
				xScale(ctx.toX(s.points[i].x)),
				yScale(ctx.toY(s.points[i].y))
			])
		);
	});

	const shapeOf = (si: number) => (symbol === 'auto' ? SYMBOLS[si % SYMBOLS.length] : symbol);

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
		places: (si) => layouts[si],
		list: true,
		symbol: (si) => ({ name: shapeOf(si), d: `M${symbolPath(shapeOf(si), 40)}` })
	});
	$effect(() => registration.unregister);
	// In a chart that starts in the browser, the series wait for the margins to settle.
	const drawn = $derived(ctx.settled ? groups : []);
	const points = pointRenderer(
		ctx,
		registration.id,
		() => groups as ChartSeries[],
		(si) => {
			const { x, y } = layouts[si];
			const d = symbolPath(shapeOf(si), Math.PI * r * r);
			return { tag: 'path', shape: (i) => ({ d: `M${round(x[i])},${round(y[i])}m${d}` }) };
		}
	);
</script>

<g class={className} data-mark="dot">
	{#each drawn as s, si (s.name)}
		<Series name={s.name} symbol={shapeOf(si)} index={si} {points} />
	{/each}
</g>

<script lang="ts" generics="T">
	import { untrack } from 'svelte';
	import Series from '#series';
	import type { Channel } from '../internal/channel.js';
	import { layout, round } from '../internal/path.js';
	import { pointRenderer } from '../internal/points.svelte.js';
	import { groupRows, inDataOrder } from '../internal/series.js';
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

	// Categories on the y axis alone make a horizontal chart, as they make horizontal bars.
	const horizontal = $derived.by(() => {
		const first = rows[0]?.points[0];
		return typeof first?.y === 'string' && typeof first.x !== 'string';
	});

	// The dots of a series in the order of x, then of y; with categories on the y axis, of y first.
	// The keyboard, the DOM and the data table all use this order, thus a user can predict the next
	// dot. The order needs the categories of the scales, thus the extent below reads the rows.
	const groups = $derived.by(() => {
		// The numbers of the values are read once for each dot, not once for each comparison.
		const { toX, toY } = ctx;
		const sorted = rows.map((s) => {
			const { points } = s;
			const xs = points.map((p) => toX(p.x));
			const ys = points.map((p) => toY(p.y));
			const [first, then] = horizontal ? [ys, xs] : [xs, ys];
			const order = [...xs.keys()].sort((a, b) => first[a] - first[b] || then[a] - then[b]);
			return { ...s, points: order.map((i) => points[i]) };
		});
		return Object.assign(sorted, { missing: rows.missing });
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
			? () => {
					const all = inDataOrder(rows);
					return { x: all.map((p) => p.x), y: all.map((p) => p.y) };
				}
			: undefined,
		anchor: (si, i, { x, y } = layouts[si]) => [x[i], y[i]],
		list: true,
		horizontal: () => horizontal,
		symbol: (si) => ({ name: shapeOf(si), d: symbolPath(shapeOf(si), 40) })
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
			const d = symbolPath(shapeOf(si), Math.PI * r * r).slice(1);
			return {
				tag: 'path',
				// A symbol keeps its shape when the drawing of a chart from a server is stretched.
				shape: (i) => ({ d: `M${round(x[i])},${round(y[i])}m${d}`, 'data-glyph': '' })
			};
		}
	);
</script>

<g class={className} data-mark="dot">
	{#each drawn as s, si (s.name)}
		<Series name={s.name} symbol={shapeOf(si)} index={si} {points} />
	{/each}
</g>

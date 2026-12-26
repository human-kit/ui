<script lang="ts" generics="T">
	import { untrack } from 'svelte';
	import type { Channel } from '../internal/channel.js';
	import { layout } from '../internal/path.js';
	import { groupRows } from '../internal/series.js';
	import { SYMBOLS, symbolPath } from '../internal/symbol.js';
	import {
		getChartPointState,
		useChartContext,
		type ChartPoint,
		type ChartSeries,
		type ChartValue
	} from '../root/context.js';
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
	const pointState = getChartPointState();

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
		return rows.map((s) => {
			const { points } = s;
			const xs = points.map((p) => toX(p.x));
			const ys = points.map((p) => toY(p.y));
			const order = points.map((_, i) => i);
			const [first, then] = horizontal ? [ys, xs] : [xs, ys];
			order.sort((a, b) => first[a] - first[b] || then[a] - then[b]);
			return { ...s, points: order.map((i) => points[i]) };
		});
	});

	// The position of each dot in the plot, made in one pass for each series.
	const layouts = $derived(
		groups.map((s) =>
			layout(s.points.length, (i) => [
				ctx.xScale(ctx.toX(s.points[i].x)),
				ctx.yScale(ctx.toY(s.points[i].y))
			])
		)
	);

	const shapeOf = (si: number) => (symbol === 'auto' ? SYMBOLS[si % SYMBOLS.length] : symbol);

	// A mark with data or channels of its own adds its values to the domains.
	const own = untrack(() => data !== undefined || x !== undefined || y !== undefined);
	const registration = ctx.register({
		read: () => groups as ChartSeries[],
		extent: own
			? () => ({
					x: rows.flatMap((s) => s.points.map((p) => p.x)),
					y: rows.flatMap((s) => s.points.map((p) => p.y))
				})
			: undefined,
		anchor(si, i) {
			const { x, y } = layouts[si];
			return [x[i], y[i]];
		},
		list: true,
		horizontal: () => horizontal,
		symbol: (si) => ({ name: shapeOf(si), d: symbolPath(shapeOf(si), 40) })
	});
	$effect(() => registration.unregister);
	const prefix = `chart-${ctx.instanceId}-${registration.id}`;
</script>

<g class={className} data-mark="dot">
	{#each groups as s, si (s.name)}
		{@const shape = shapeOf(si)}
		{@const d = symbolPath(shape, Math.PI * r * r)}
		<g
			role="group"
			aria-label={s.name || undefined}
			data-series={s.name || undefined}
			data-symbol={shape}
		>
			{#each s.points as p, i (p.key)}
				<!-- The points are a roving tab stop: one has 0, the rest -1. -->
				<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
				<path
					{d}
					transform="translate({layouts[si].rx[i]},{layouts[si].ry[i]})"
					fill="currentColor"
					data-point=""
					id="{prefix}-{si}-{i}"
					role="img"
					tabindex={pointState.tabStop === `${prefix}-${si}-${i}` ? 0 : -1}
					aria-label={pointState.label(registration.id, p as ChartPoint)}
					aria-current={pointState.selected.key === p.key && pointState.selected.series === p.series
						? 'true'
						: undefined}
					data-focused={pointState.focusedId === `${prefix}-${si}-${i}` ? 'true' : undefined}
					data-focus-visible={pointState.visibleId === `${prefix}-${si}-${i}` ? 'true' : undefined}
					data-selected={pointState.selected.key === p.key &&
					pointState.selected.series === p.series
						? 'true'
						: undefined}
				/>
			{/each}
		</g>
	{/each}
</g>

<script lang="ts" generics="T">
	import { untrack } from 'svelte';
	import { dev } from '../../internal/environment.js';
	import { shareFormat } from '../internal/number.js';
	import { read, type Channel } from '../internal/channel.js';
	import { point } from '../internal/point.svelte';
	import { rectPath } from '../internal/rect.js';
	import { groupRows, hasSize, onlyDrawn, withMissing } from '../internal/series.js';
	import { cellCounts } from '../internal/waffle.js';
	import {
		getChartPoints,
		useChartContext,
		type ChartPoint,
		type ChartSeries,
		type ChartValue
	} from '../root/context.js';
	import type { ChartWaffleProps } from '../types.js';

	let {
		data,
		x,
		y,
		series,
		key,
		name,
		columns = 10,
		rows = 10,
		gap = 2,
		radius = 0,
		class: className = ''
	}: ChartWaffleProps<T> = $props();

	const ctx = useChartContext('Chart.Waffle');
	const pointState = getChartPoints();

	const source = $derived((data ?? ctx.data) as readonly T[]);
	const yChannel = $derived((y ?? ctx.y) as Channel<T, ChartValue> | undefined);
	// One series, in the order of the data. A negative value is not a part of a whole.
	const groups = $derived.by(() => {
		const rows = groupRows(
			source,
			(x ?? ctx.x) as Channel<T, ChartValue> | undefined,
			yChannel,
			(series ?? ctx.series) as Channel<T, string> | undefined,
			name,
			(key ?? ctx.key) as Channel<T, ChartValue> | undefined
		);
		return onlyDrawn(withMissing(rows.slice(0, 1), rows, true), hasSize);
	});
	$effect(() => {
		if (dev && yChannel && source.some((row, i) => Number(read(yChannel, row, i)) < 0)) {
			console.warn('Chart.Waffle: a negative value has no cells.');
		}
	});
	const points = $derived(groups[0]?.points ?? []);

	const percent = $derived(shareFormat(ctx.locale, 1));
	const total = $derived(points.reduce((sum, p) => sum + +p.y, 0));

	const across = $derived(Math.max(1, Math.floor(columns) || 1));
	const down = $derived(Math.max(1, Math.floor(rows) || 1));
	const counts = $derived(
		cellCounts(
			points.map((p) => +p.y),
			across * down
		)
	);
	/** The index of the first cell of each part. The cells go along the rows, from the top. */
	const starts = $derived.by(() => {
		let start = 0;
		return counts.map((count) => (start += count) - count);
	});

	// The cells are squares, and the grid is in the middle of the plot.
	const grid = $derived.by(() => {
		const { left, right, top, bottom } = ctx.margin;
		const [width, height] = [ctx.width - left - right, ctx.height - top - bottom];
		const size = Math.max(0, Math.min(width / across, height / down));
		return {
			size,
			x: left + (width - size * across) / 2,
			y: top + (height - size * down) / 2,
			side: Math.max(0, size - Math.min(Math.max(gap, 0), size / 2))
		};
	});
	const place = (cell: number): [number, number] => [
		grid.x + (cell % across) * grid.size + (grid.size - grid.side) / 2,
		grid.y + Math.floor(cell / across) * grid.size + (grid.size - grid.side) / 2
	];

	const own = untrack(() => data !== undefined || x !== undefined || y !== undefined);
	const registration = ctx.register({
		read: () => groups as ChartSeries[],
		extent: own ? () => ({ x: points.map((p) => p.x), y: points.map((p) => p.y) }) : undefined,
		anchor(_, i) {
			const [px, py] = place(starts[i] + Math.floor(Math.max(counts[i] - 1, 0) / 2));
			return [px + grid.side / 2, py + grid.side / 2];
		},
		distance(_, i, px, py) {
			const [column, row] = [(px - grid.x) / grid.size, (py - grid.y) / grid.size].map(Math.floor);
			if (!(column >= 0 && row >= 0 && column < across && row < down)) return Infinity;
			const cell = row * across + column;
			return cell >= starts[i] && cell < starts[i] + counts[i] ? 0 : Infinity;
		},
		share: (p) => (total && hasSize(p) ? percent(+p.y / total) : '')
	});
	$effect(() => registration.unregister);
	// The cells are squares: a stretch would make them wide.
	ctx.keepShape(() => [grid.size * across, grid.size * down]);
	const prefix = `chart-${ctx.instanceId}-${registration.id}-0-`;

	const paths = $derived(
		counts.map((count, i) => {
			let d = '';
			for (let cell = starts[i]; cell < starts[i] + count; cell++) {
				const [px, py] = place(cell);
				d += rectPath({ x: px, y: py, width: grid.side, height: grid.side }, radius);
			}
			if (d) return d;
			// A value without a cell has no shape, but its point keeps a place for the focus.
			const [px, py] = place(Math.min(starts[i], across * down - 1));
			return rectPath({ x: px, y: py, width: 0, height: 0 });
		})
	);
	const extras = $derived(points.map((p) => ({ category: ctx.formatX(ctx.toX(p.x)) })));
</script>

<g class={className} data-mark="waffle" fill="currentColor">
	{#each groups as s (s.name)}
		<g role="group" aria-label={s.name || undefined} data-series={s.name || undefined}>
			{#each s.points as p, i (p.key)}
				{@render point(
					pointState,
					prefix + i,
					p as ChartPoint,
					pointState.label(registration.id, p as ChartPoint),
					paths[i],
					extras[i]
				)}
			{/each}
		</g>
	{/each}
</g>

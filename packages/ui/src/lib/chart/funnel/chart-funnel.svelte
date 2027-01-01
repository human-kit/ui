<script lang="ts" generics="T">
	import { untrack } from 'svelte';
	import { dev } from '../../internal/environment.js';
	import { shareFormat } from '../internal/number.js';
	import { read, type Channel } from '../internal/channel.js';
	import { round } from '../internal/path.js';
	import { point } from '../internal/point.svelte';
	import { rectDistance } from '../internal/rect.js';
	import { groupRows, hasSize, onlyDrawn, withMissing } from '../internal/series.js';
	import {
		getChartPoints,
		useChartContext,
		type ChartPoint,
		type ChartSeries,
		type ChartValue
	} from '../root/context.js';
	import type { ChartFunnelProps } from '../types.js';

	let {
		data,
		x,
		y,
		series,
		key,
		name,
		shape = 'taper',
		padding = 2,
		labels = true,
		class: className = ''
	}: ChartFunnelProps<T> = $props();

	const ctx = useChartContext('Chart.Funnel');
	const pointState = getChartPoints();

	// One series, in the order of the data. A negative value has no width, thus it is not a stage.
	const groups = $derived.by(() => {
		const rows = groupRows(
			(data ?? ctx.data) as readonly T[],
			(x ?? ctx.x) as Channel<T, ChartValue> | undefined,
			(y ?? ctx.y) as Channel<T, ChartValue> | undefined,
			(series ?? ctx.series) as Channel<T, string> | undefined,
			name,
			(key ?? ctx.key) as Channel<T, ChartValue> | undefined
		);
		return onlyDrawn(withMissing(rows.slice(0, 1), rows, true), hasSize);
	});
	const points = $derived(groups[0]?.points ?? []);

	$effect(() => {
		const rows = (data ?? ctx.data) as readonly T[];
		const channel = (y ?? ctx.y) as Channel<T, ChartValue> | undefined;
		if (dev && channel && rows.some((row, i) => Number(read(channel, row, i)) < 0)) {
			console.warn('Chart.Funnel: a negative value has no stage.');
		}
	});

	const percent = $derived(shareFormat(ctx.locale, 1));
	const first = $derived(points.length ? +points[0].y : 0);
	const largest = $derived(points.reduce((most, p) => Math.max(most, +p.y), 0));

	const m = $derived(ctx.margin);
	const middle = $derived((m.left + ctx.width - m.right) / 2);
	const space = $derived(Math.max(0, ctx.width - m.left - m.right));
	const step = $derived(Math.max(0, ctx.height - m.top - m.bottom) / Math.max(points.length, 1));
	const height = $derived(Math.max(0, step - Math.max(padding, 0)));
	const widthOf = (p: ChartPoint<T>) => (largest ? (space * +p.y) / largest : 0);
	const top = (i: number) => m.top + step * i + (step - height) / 2;

	// A mark with data or channels of its own adds its values to the domains.
	const own = untrack(() => data !== undefined || x !== undefined || y !== undefined);
	const registration = ctx.register({
		read: () => groups as ChartSeries[],
		extent: own ? () => ({ x: points.map((p) => p.x), y: points.map((p) => p.y) }) : undefined,
		anchor: (_, i) => [middle, top(i) + height / 2],
		// All of the row of a stage is under the pointer: the last stages can be narrow.
		distance: (_, i, px, py) =>
			rectDistance({ x: middle - space / 2, y: top(i), width: space, height }, px, py),
		// The part of the first stage that comes to each stage.
		share: (p) => (first && hasSize(p) ? percent(+p.y / first) : '')
	});
	$effect(() => registration.unregister);
	const prefix = `chart-${ctx.instanceId}-${registration.id}`;

	const paths = $derived(
		points.map((p, i) => {
			const wide = widthOf(p) / 2;
			// A stage goes to the width of the next one. The last stage keeps its width.
			const next = shape === 'taper' && i < points.length - 1 ? widthOf(points[i + 1]) / 2 : wide;
			const [y0, y1] = [round(top(i)), round(top(i) + height)];
			return `M${round(middle - wide)},${y0}H${round(middle + wide)}L${round(middle + next)},${y1}H${round(middle - next)}Z`;
		})
	);

	function labelText(p: ChartPoint<T>) {
		return typeof labels === 'function'
			? labels(p)
			: `${ctx.formatX(ctx.toX(p.x))} ${ctx.formatY(ctx.toY(p.y))}`;
	}
</script>

<g class={className} data-mark="funnel" data-shape={shape} fill="currentColor">
	{#each groups as s, si (s.name)}
		<g role="group" aria-label={s.name || undefined} data-series={s.name || undefined}>
			{#each s.points as p, i (p.key)}
				{@render point(
					pointState,
					`${prefix}-${si}-${i}`,
					p as ChartPoint,
					pointState.label(registration.id, p as ChartPoint),
					paths[i],
					{ category: String(p.x) }
				)}
			{/each}
		</g>
	{/each}
	{#if labels}
		<!-- The names of the stages already have these texts: the labels are for the eye only. -->
		<g aria-hidden="true" data-funnel-labels="" text-anchor="middle">
			{#each points as p, i (p.key)}
				<text
					x={round(middle)}
					y={round(top(i) + height / 2)}
					dy="0.32em"
					style:transform-origin={ctx.origin(round(middle), round(top(i) + height / 2))}
					data-category={String(p.x)}
					visibility={height < 14 ? 'hidden' : undefined}
				>
					{labelText(p)}
				</text>
			{/each}
		</g>
	{/if}
</g>

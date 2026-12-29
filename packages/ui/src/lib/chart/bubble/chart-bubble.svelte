<script lang="ts" generics="T">
	import { channelName, read, type Channel } from '../internal/channel.js';
	import { circlePath } from '../internal/circle.js';
	import { point } from '../internal/point.svelte';
	import { groupRows, inDataOrder } from '../internal/series.js';
	import { axisText, numberFormatter, pointName } from '../internal/texts.js';
	import {
		getChartPoints,
		useChartContext,
		type ChartMissing,
		type ChartPoint,
		type ChartSeries,
		type ChartTexts,
		type ChartValue
	} from '../root/context.js';
	import type { ChartBubbleProps } from '../types.js';

	let {
		data,
		x,
		y,
		series,
		key,
		name,
		size,
		r = 24,
		label,
		sizeLabel = '',
		sizeFormat,
		class: className = ''
	}: ChartBubbleProps<T> = $props();

	const ctx = useChartContext('Chart.Bubble');
	const pointState = getChartPoints();

	const amount = (row: T, i: number) => {
		const v = read(size, row, i);
		return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null;
	};

	// The bubbles of a series in the order of x, then of y, as the dots of a dot mark. A row without
	// a size of zero or more has no bubble.
	const groups = $derived.by(() => {
		const yChannel = (y ?? ctx.y) as Channel<T, ChartValue> | undefined;
		return groupRows(
			data,
			(x ?? ctx.x) as Channel<T, ChartValue> | undefined,
			yChannel && ((row, i) => (amount(row, i) === null ? null : read(yChannel, row, i))),
			(series ?? ctx.series) as Channel<T, string> | undefined,
			name,
			(key ?? ctx.key) as Channel<T, ChartValue> | undefined
		);
	});
	const sorted = $derived(
		groups.map((s) => ({
			...s,
			points: [...s.points].sort(
				(a, b) => ctx.toX(a.x) - ctx.toX(b.x) || ctx.toY(a.y) - ctx.toY(b.y)
			)
		}))
	);
	const sizes = $derived(sorted.map((s) => s.points.map((p) => amount(p.datum, p.index)!)));
	const largest = $derived(sizes.flat().reduce((most, v) => Math.max(most, v), 0));

	// The area of a bubble is in proportion to its size, thus the radius is a square root.
	const bubbles = $derived(
		sorted.map((s, si) =>
			s.points.map((p, i) => ({
				x: ctx.xScale(ctx.toX(p.x)),
				y: ctx.yScale(ctx.toY(p.y)),
				r: largest ? Math.max(r, 0) * Math.sqrt(sizes[si][i] / largest) : 0
			}))
		)
	);

	const format = $derived(numberFormatter(sizeFormat, ctx.locale));
	function texts(si: number, i: number): ChartTexts {
		const p = sorted[si].points[i];
		const position: ChartTexts['values'] = [
			[ctx.xLabel ?? '', ctx.formatX(ctx.toX(p.x))],
			[ctx.yLabel ?? '', ctx.formatY(ctx.toY(p.y))],
			[sizeLabel, format(sizes[si][i])]
		];
		if (label) return { key: label(p.datum), values: position };
		// Without a name, the position identifies the bubble.
		return { key: position[0].join(' ').trim(), values: position.slice(1) };
	}

	const registration = ctx.register({
		read: () => sorted as ChartSeries[],
		extent: () => ({
			x: inDataOrder(groups).map((p) => p.x),
			y: inDataOrder(groups).map((p) => p.y)
		}),
		anchor(si, i) {
			const bubble = bubbles[si][i];
			return [bubble.x, bubble.y - bubble.r, texts(si, i)];
		},
		// In a bubble the distance is less than zero, and the smallest bubble is the nearest one: a
		// small bubble can be on a large one.
		distance(si, i, px, py) {
			const bubble = bubbles[si][i];
			const d = Math.hypot(px - bubble.x, py - bubble.y) - bubble.r;
			return d > 0 ? d * d : -1 / (1 + bubble.r);
		},
		list: true,
		table(rowHeader) {
			// The keyboard does not go to a row without a bubble, thus these come last.
			const missing = groups.missing ?? [];
			const named = [...sorted.map((s) => s.name), ...missing.map((p) => p.series)].some(Boolean);
			const row = (point: ChartMissing, values: string[]) => ({
				point,
				header: label?.(point.datum as T),
				cells: [...(named ? [point.series] : []), ...values].map((text): [string] => [text])
			});
			/** The text of a value of the row: the mark can be without a bubble for a different one. */
			const text = (axis: 'x' | 'y', p: ChartMissing) => {
				const channel = (axis === 'x' ? (x ?? ctx.x) : (y ?? ctx.y)) as Channel<T, ChartValue>;
				return axisText(ctx, axis, read(channel, p.datum as T, p.index));
			};
			return {
				head: [
					...(label ? [rowHeader ?? 'name'] : []),
					...(named ? [channelName(series ?? ctx.series, 'series')] : []),
					ctx.xLabel ?? channelName(x ?? ctx.x, 'x'),
					ctx.yLabel ?? channelName(y ?? ctx.y, 'y'),
					sizeLabel || channelName(size, 'size')
				],
				rows: [
					...sorted.flatMap((s, si) =>
						s.points.map((p, i) =>
							row(p, [ctx.formatX(ctx.toX(p.x)), ctx.formatY(ctx.toY(p.y)), format(sizes[si][i])])
						)
					),
					...missing.map((p) => {
						const v = read(size, p.datum as T, p.index);
						return row(p, [
							text('x', p),
							text('y', p),
							Number.isFinite(v) ? format(v as number) : ''
						]);
					})
				]
			};
		}
	});
	$effect(() => registration.unregister);
	const prefix = `chart-${ctx.instanceId}-${registration.id}`;

	// The attributes of the bubbles, made in one pass for each cause of a change.
	const names = $derived(
		sorted.map((s, si) => s.points.map((p, i) => pointName(ctx, p as ChartPoint, texts(si, i))))
	);
	const paths = $derived(bubbles.map((s) => s.map((b) => circlePath(b.x, b.y, b.r))));
</script>

<g class={className} data-mark="bubble" fill="currentColor">
	{#each sorted as s, si (s.name)}
		<g role="group" aria-label={s.name || undefined} data-series={s.name || undefined}>
			{#each s.points as p, i (p.key)}
				{@render point(
					pointState,
					`${prefix}-${si}-${i}`,
					p as ChartPoint,
					names[si][i],
					paths[si][i],
					{ glyph: true }
				)}
			{/each}
		</g>
	{/each}
</g>

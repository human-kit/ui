<script lang="ts" generics="T">
	import { channelName, read, type Channel } from '../internal/channel.js';
	import { round } from '../internal/path.js';
	import { point } from '../internal/point.svelte';
	import { clampTo, rectDistance, type Rect } from '../internal/rect.js';
	import { groupRows, inDataOrder } from '../internal/series.js';
	import { axisText, pointName, pointRows, pointTable, toNumber } from '../internal/texts.js';
	import { CANDLE_WORDS, useWords } from '../internal/words.js';
	import {
		getChartPointState,
		useChartContext,
		type ChartPoint,
		type ChartSeries,
		type ChartTexts,
		type ChartValue
	} from '../root/context.js';
	import type { ChartCandlestickProps } from '../types.js';

	let {
		data,
		x,
		y,
		series,
		key,
		name,
		open,
		high,
		low,
		shape = 'candle',
		size = 0.7,
		valueLabels,
		class: className = ''
	}: ChartCandlestickProps<T> = $props();

	const ctx = useChartContext('Chart.Candlestick');
	const pointState = getChartPointState();

	/** The four values of a row: open, high, low and close. */
	type Values = [number, number, number, number];

	const xChannel = $derived((x ?? ctx.x) as Channel<T, ChartValue> | undefined);
	const close = $derived((y ?? ctx.y) as Channel<T, ChartValue> | undefined);
	const valuesOf = (row: T, i: number): Values => [
		toNumber(read(open, row, i)),
		toNumber(read(high, row, i)),
		toNumber(read(low, row, i)),
		close ? toNumber(read(close, row, i)) : NaN
	];

	// A row without its four values has no candle.
	const groups = $derived(
		groupRows(
			data,
			xChannel,
			close && ((row, i) => (valuesOf(row, i).every(Number.isFinite) ? read(close, row, i) : null)),
			(series ?? ctx.series) as Channel<T, string> | undefined,
			name,
			(key ?? ctx.key) as Channel<T, ChartValue> | undefined
		)
	);
	const values = $derived(groups.map((s) => s.points.map((p) => valuesOf(p.datum, p.index))));

	const at = (p: ChartPoint<T>) => ctx.xScale(ctx.toX(p.x));
	/** The position of a value. A candle does not go out of the plot. */
	const along = (value: number) => clampTo(ctx.yScale, value);

	// The width of a candle is a part of its band, or of the smallest distance between two candles.
	const MAX_WIDTH = 40;
	const width = $derived.by(() => {
		let step = ctx.xScale.bandwidth;
		if (!step) {
			step = Infinity;
			for (const s of groups) {
				const places = s.points.map(at).sort((a, b) => a - b);
				for (let i = 1; i < places.length; i++) {
					const gap = places[i] - places[i - 1];
					if (gap > 0 && gap < step) step = gap;
				}
			}
		}
		return Math.min(step, MAX_WIDTH) * Math.min(Math.max(size, 0), 1);
	});

	// The box around each candle, from the lowest to the highest value.
	const boxes = $derived(
		groups.map((s, si) =>
			s.points.map((p, i): Rect => {
				const all = values[si][i].map(along);
				const [top, bottom] = [Math.min(...all), Math.max(...all)];
				return { x: at(p) - width / 2, y: top, width, height: bottom - top };
			})
		)
	);

	function shapePath(si: number, i: number) {
		const box = boxes[si][i];
		const [left, right, middle] = [box.x, box.x + width, box.x + width / 2].map(round);
		const [top, bottom] = [round(box.y), round(box.y + box.height)];
		const [o, , , c] = values[si][i].map((value) => round(along(value)));
		if (shape === 'ohlc')
			return `M${middle},${top}V${bottom}M${left},${o}H${middle}M${middle},${c}H${right}`;
		const [bodyTop, bodyBottom] = [Math.min(o, c), Math.max(o, c)];
		return `M${middle},${top}V${bodyTop}M${left},${bodyTop}H${right}V${bodyBottom}H${left}ZM${middle},${bodyBottom}V${bottom}`;
	}

	const words = useWords(ctx, CANDLE_WORDS, () => valueLabels);
	const labels = $derived(words());
	const placeText = (p: ChartPoint<T>) => ctx.formatX(ctx.toX(p.x));
	function texts(si: number, i: number): ChartTexts {
		const place = placeText(groups[si].points[i]);
		return {
			key: ctx.xLabel ? `${ctx.xLabel} ${place}` : place,
			values: valueTexts(values[si][i])
		};
	}
	/** The texts of the four values. A row without a candle can have some of them. */
	const valueTexts = (all: Values): ChartTexts['values'] => {
		const [o, h, l, c] = all.map((value) => axisText(ctx, 'y', value));
		return [
			[labels.open, o],
			[labels.high, h],
			[labels.low, l],
			[labels.close, c]
		];
	};

	const registration = ctx.register({
		read: () => groups as ChartSeries[],
		extent: () => ({
			x: inDataOrder(groups).map((p) => p.x),
			y: values.flat(2)
		}),
		anchor(si, i) {
			const box = boxes[si][i];
			return [box.x + box.width / 2, box.y, texts(si, i)];
		},
		distance: (si, i, px, py) => rectDistance(boxes[si][i], px, py),
		table: (rowHeader) =>
			pointTable(
				pointRows(
					groups,
					(si, i, p) => ({ ...texts(si, i), key: placeText(p) }),
					({ datum, index, x }) => ({
						key: axisText(ctx, 'x', x),
						values: valueTexts(valuesOf(datum as T, index))
					})
				),
				rowHeader ?? ctx.xLabel ?? channelName(xChannel, 'x'),
				channelName(series ?? ctx.series, 'series')
			)
	});
	$effect(() => registration.unregister);
	const prefix = `chart-${ctx.instanceId}-${registration.id}`;

	// The attributes of the candles, made in one pass for each cause of a change.
	const names = $derived(
		groups.map((s, si) => s.points.map((p, i) => pointName(ctx, p as ChartPoint, texts(si, i))))
	);
	const paths = $derived(groups.map((s, si) => s.points.map((_, i) => shapePath(si, i))));
	const extras = $derived(
		values.map((s) =>
			s.map(([o, , , c]) => ({ direction: c > o ? 'up' : c < o ? 'down' : 'same' }))
		)
	);
</script>

<g
	class={className}
	data-mark="candlestick"
	data-shape={shape}
	fill={shape === 'ohlc' ? 'none' : 'currentColor'}
	stroke="currentColor"
>
	{#each groups as s, si (s.name)}
		<g role="group" aria-label={s.name || undefined} data-series={s.name || undefined}>
			{#each s.points as p, i (p.key)}
				{@render point(
					pointState,
					`${prefix}-${si}-${i}`,
					p as ChartPoint,
					names[si][i],
					paths[si][i],
					extras[si][i]
				)}
			{/each}
		</g>
	{/each}
</g>

<script lang="ts" generics="T extends ChartBoxSummary">
	import { channelName, read, type Channel } from '../internal/channel.js';
	import { round } from '../internal/path.js';
	import { point } from '../internal/point.svelte';
	import { clampTo, rectDistance, type Rect } from '../internal/rect.js';
	import { groupRows, inDataOrder } from '../internal/series.js';
	import { axisText, pointName, pointRows, pointTable, rangeText } from '../internal/texts.js';
	import { OUTLIERS_WORD, SUMMARY_WORDS, useWords } from '../internal/words.js';
	import {
		getChartPointState,
		useChartContext,
		type ChartMissing,
		type ChartPoint,
		type ChartSeries,
		type ChartTexts,
		type ChartValue
	} from '../root/context.js';
	import type { ChartBoxProps, ChartBoxSummary } from '../types.js';

	let {
		data,
		x,
		y,
		series,
		key,
		name,
		size = 0.6,
		r = 3,
		valueLabels,
		class: className = ''
	}: ChartBoxProps<T> = $props();

	const ctx = useChartContext('Chart.Box');
	const pointState = getChartPointState();

	const xChannel = $derived((x ?? ctx.x) as Channel<T, ChartValue> | undefined);
	const yChannel = $derived((y ?? ctx.y) as Channel<T, ChartValue> | undefined);

	// Categories on the y axis make horizontal boxes, as they make horizontal bars.
	const horizontal = $derived(
		!!yChannel && data.some((row, i) => typeof read(yChannel, row, i) === 'string')
	);

	const five = (row: T) => [row.low, row.q1, row.median, row.q3, row.high];
	const outliers = (row: T) => (row.outliers ?? []).filter(Number.isFinite);

	// The value of a point is the median. A row without its five numbers has no box.
	const groups = $derived.by(() => {
		const value = (row: T) => (five(row).every(Number.isFinite) ? row.median : null);
		return groupRows(
			data,
			horizontal ? value : xChannel,
			horizontal ? yChannel : value,
			(series ?? ctx.series) as Channel<T, string> | undefined,
			name,
			(key ?? ctx.key) as Channel<T, ChartValue> | undefined
		);
	});

	const band = $derived(horizontal ? ctx.yScale : ctx.xScale);
	const along = $derived(horizontal ? ctx.xScale : ctx.yScale);
	const place = (p: ChartPoint<T>) => band(horizontal ? ctx.toY(p.y) : ctx.toX(p.x));

	// The series share the band: one slot for each of them, with a small space between two boxes.
	const slot = $derived(
		((band.bandwidth || 40) * Math.min(Math.max(size, 0), 1)) / Math.max(groups.length, 1)
	);
	const width = $derived(groups.length > 1 ? slot * 0.85 : slot);
	const middle = (p: ChartPoint<T>, si: number) => place(p) + (si - (groups.length - 1) / 2) * slot;

	// The rectangle around each box, from the lowest to the highest value with the outliers.
	const bounds = $derived(
		groups.map((s, si) =>
			s.points.map((p): Rect => {
				const ends = [...five(p.datum), ...outliers(p.datum)].map((value) => clampTo(along, value));
				let [a, b] = [Infinity, -Infinity];
				for (const end of ends) [a, b] = [Math.min(a, end), Math.max(b, end)];
				const from = middle(p, si) - width / 2;
				return horizontal
					? { x: a, y: from, width: b - a, height: width }
					: { x: from, y: a, width, height: b - a };
			})
		)
	);

	/** One path for a box: the whiskers, the box, the line of the median and the outliers. */
	function boxPath(p: ChartPoint<T>, si: number) {
		const center = middle(p, si);
		const at = (across: number, value: number) => {
			const position = [round(center + across), round(clampTo(along, value))];
			return (horizontal ? position.reverse() : position).join();
		};
		const { low, q1, median, q3, high } = p.datum;
		const half = width / 2;
		let d = `M${at(-half, q1)}L${at(half, q1)}L${at(half, q3)}L${at(-half, q3)}Z`;
		d += `M${at(-half, median)}L${at(half, median)}`;
		for (const [from, to] of [
			[q1, low],
			[q3, high]
		]) {
			d += `M${at(0, from)}L${at(0, to)}M${at(-half / 2, to)}L${at(half / 2, to)}`;
		}
		const radius = Math.max(r, 0);
		const [a, b] = along.domain;
		for (const value of outliers(p.datum)) {
			// An outlier out of a domain from the consumer has no place in the plot.
			if (value < Math.min(a, b) || value > Math.max(a, b)) continue;
			const start = at(horizontal ? 0 : -radius, value).split(',');
			if (horizontal) start[0] = `${round(+start[0] - radius)}`;
			d += `M${start}a${radius},${radius} 0 1 0 ${2 * radius},0a${radius},${radius} 0 1 0 ${-2 * radius},0Z`;
		}
		return d;
	}

	const words = useWords(ctx, { ...SUMMARY_WORDS, outliers: OUTLIERS_WORD }, () => valueLabels);
	const labels = $derived(words());
	// A row without a box can have some of its numbers. The text of the others is empty.
	const format = (value: number) => axisText(ctx, horizontal ? 'x' : 'y', value);
	const placeLabel = $derived(horizontal ? ctx.yLabel : ctx.xLabel);
	const placeText = (p: ChartPoint<T>) =>
		horizontal ? ctx.formatY(ctx.toY(p.y)) : ctx.formatX(ctx.toX(p.x));
	function values(row: T, others: string): ChartTexts['values'] {
		const out: ChartTexts['values'] = [
			[labels.median, format(row.median)],
			[labels.quartiles, rangeText(format(row.q1), format(row.q3))],
			[labels.range, rangeText(format(row.low), format(row.high))]
		];
		if (others) out.push([labels.outliers, others]);
		return out;
	}
	// A name has the number of outliers, because a list can be long. The table has their values.
	const texts = (p: ChartPoint<T>): ChartTexts => ({
		key: placeLabel ? `${placeLabel} ${placeText(p)}` : placeText(p),
		values: values(p.datum, `${outliers(p.datum).length || ''}`)
	});

	const rowTexts = (row: ChartMissing): ChartTexts => {
		const datum = row.datum as T;
		return {
			key: axisText(ctx, horizontal ? 'y' : 'x', horizontal ? row.y : row.x),
			values: values(datum, outliers(datum).map(format).join(', '))
		};
	};

	const registration = ctx.register({
		read: () => groups as ChartSeries[],
		extent() {
			const points = inDataOrder(groups);
			const places = points.map((p) => (horizontal ? p.y : p.x));
			const numbers = points.flatMap((p) => [...five(p.datum), ...outliers(p.datum)]);
			return horizontal ? { x: numbers, y: places } : { x: places, y: numbers };
		},
		anchor(si, i) {
			const box = bounds[si][i];
			return [box.x + box.width / 2, box.y, texts(groups[si].points[i])];
		},
		distance: (si, i, px, py) => rectDistance(bounds[si][i], px, py),
		horizontal: () => horizontal,
		table: (rowHeader) =>
			pointTable(
				pointRows(groups, (_, __, p) => rowTexts(p), rowTexts),
				rowHeader ??
					placeLabel ??
					(horizontal ? channelName(yChannel, 'y') : channelName(xChannel, 'x')),
				channelName(series ?? ctx.series, 'series')
			)
	});
	$effect(() => registration.unregister);
	const prefix = `chart-${ctx.instanceId}-${registration.id}`;

	// The attributes of the boxes, made in one pass for each cause of a change.
	const names = $derived(
		groups.map((s) => s.points.map((p) => pointName(ctx, p as ChartPoint, texts(p))))
	);
	const paths = $derived(groups.map((s, si) => s.points.map((p) => boxPath(p, si))));
</script>

<g
	class={className}
	data-mark="box"
	data-orientation={horizontal ? 'horizontal' : 'vertical'}
	fill="none"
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
					paths[si][i]
				)}
			{/each}
		</g>
	{/each}
</g>

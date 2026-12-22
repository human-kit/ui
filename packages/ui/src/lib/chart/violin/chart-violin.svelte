<script lang="ts" generics="T">
	import { untrack } from 'svelte';
	import { channelName, read, type Channel } from '../internal/channel.js';
	import { round } from '../internal/path.js';
	import { point } from '../internal/point.svelte';
	import { clampTo, rectDistance, type Rect } from '../internal/rect.js';
	import { pointName, pointTable, type PointRow } from '../internal/texts.js';
	import {
		getChartPointState,
		useChartContext,
		type ChartPoint,
		type ChartTexts,
		type ChartValue
	} from '../root/context.js';
	import { density } from '../transforms/density.js';
	import { boxes } from '../transforms/quartiles.js';
	import type { ChartViolinProps } from '../types.js';

	let {
		data,
		x,
		y,
		size = 0.8,
		bandwidth,
		valueLabels,
		class: className = ''
	}: ChartViolinProps<T> = $props();

	const ctx = useChartContext('Chart.Violin');
	const pointState = getChartPointState();

	const rows = $derived((data ?? ctx.data) as readonly T[]);
	const xChannel = $derived((x ?? ctx.x) as Channel<T, ChartValue> | undefined);
	const yChannel = $derived((y ?? ctx.y) as Channel<T, ChartValue> | undefined);

	// Categories on the y axis make horizontal violins, as they make horizontal bars.
	const horizontal = $derived(
		!!yChannel && rows.some((row, i) => typeof read(yChannel, row, i) === 'string')
	);

	// One violin for each category: its numbers, and its curve from the lowest to the highest value.
	const violins = $derived.by(() => {
		const [category, value] = horizontal ? [yChannel, xChannel] : [xChannel, yChannel];
		if (!category || !value) return [];
		const by = category as Channel<T, string>;
		const number = value as Channel<T, number>;
		return boxes(rows, { by, value: number, whisker: Infinity }).map((box) => ({
			...box,
			curve: density(box.rows, {
				value: number,
				bandwidth,
				count: 48,
				domain: [box.low, box.high]
			})
		}));
	});
	const points = $derived(
		violins.map(({ group, median, rows: [datum] }, index): ChartPoint<T> => {
			const [x, y] = horizontal ? [median, group] : [group, median];
			return { datum, index, key: group, series: '', x, y };
		})
	);

	const band = $derived(horizontal ? ctx.yScale : ctx.xScale);
	const along = $derived(horizontal ? ctx.xScale : ctx.yScale);
	const middle = (i: number) => band(horizontal ? ctx.toY(points[i].y) : ctx.toX(points[i].x));
	const half = $derived(((band.bandwidth || 40) * Math.min(Math.max(size, 0), 1)) / 2);
	// One scale for all of the violins: the violins then have the same area.
	const peak = $derived(
		violins.reduce((max, v) => v.curve.reduce((m, p) => Math.max(m, p.density), max), 0) || 1
	);

	const bounds = $derived(
		violins.map(({ low, high }, i): Rect => {
			const [a, b] = [clampTo(along, low), clampTo(along, high)];
			const [start, length] = [Math.min(a, b), Math.abs(a - b)];
			const from = middle(i) - half;
			return horizontal
				? { x: start, y: from, width: length, height: 2 * half }
				: { x: from, y: start, width: 2 * half, height: length };
		})
	);

	/** The outline goes up one side and down the other one. The line across it is the median. */
	function outline(i: number) {
		const { curve, median } = violins[i];
		const center = middle(i);
		const at = (across: number, value: number) => {
			const position = [round(center + across), round(clampTo(along, value))];
			return (horizontal ? position.reverse() : position).join();
		};
		const side = (sign: number) => curve.map((p) => at((sign * half * p.density) / peak, p.value));
		// The width at the median is between the two nearest positions of the curve.
		const next = Math.max(
			1,
			curve.findIndex((p) => p.value >= median)
		);
		const [a, b] = [curve[next - 1], curve[next]];
		const part = b.value > a.value ? (median - a.value) / (b.value - a.value) : 0;
		const width = (half * (a.density + (b.density - a.density) * part)) / peak;
		return `M${side(-1).join('L')}L${side(1).reverse().join('L')}ZM${at(-width, median)}L${at(width, median)}`;
	}

	const labels = $derived({
		median: 'Median',
		quartiles: 'Quartiles',
		range: 'Range',
		count: 'Values',
		...valueLabels
	});
	const format = (value: number) => (horizontal ? ctx.formatX(value) : ctx.formatY(value));
	const placeLabel = $derived(horizontal ? ctx.yLabel : ctx.xLabel);
	const values = (i: number): ChartTexts['values'] => {
		const { median, q1, q3, low, high, count } = violins[i];
		return [
			[labels.median, format(median)],
			[labels.quartiles, `${format(q1)} – ${format(q3)}`],
			[labels.range, `${format(low)} – ${format(high)}`],
			[labels.count, `${count}`]
		];
	};
	const texts = (i: number): ChartTexts => ({
		key: [placeLabel, violins[i].group].filter(Boolean).join(' '),
		values: values(i)
	});

	// The values of the rows go into the domain, not only the medians.
	const registration = untrack(() =>
		ctx.register({
			read: () => (points.length ? [{ name: '', points: points as ChartPoint[], breaks: [] }] : []),
			extent() {
				const places = violins.map((v) => v.group);
				const numbers = violins.flatMap((v) => [v.low, v.high]);
				return horizontal ? { x: numbers, y: places } : { x: places, y: numbers };
			},
			anchor: (_, i) => [bounds[i].x + bounds[i].width / 2, bounds[i].y, texts(i)],
			distance: (_, i, px, py) => rectDistance(bounds[i], px, py),
			horizontal: () => horizontal,
			table: (rowHeader) =>
				pointTable(
					points.map((p, i): PointRow => [
						p as ChartPoint,
						{ key: violins[i].group, values: values(i) }
					]),
					rowHeader ??
						placeLabel ??
						(horizontal ? channelName(yChannel, 'y') : channelName(xChannel, 'x')),
					''
				)
		})
	);
	$effect(() => registration.unregister);
	const prefix = `chart-${ctx.instanceId}-${registration.id}-0-`;

	const names = $derived(points.map((p, i) => pointName(ctx, p as ChartPoint, texts(i))));
	const paths = $derived(violins.map((_, i) => outline(i)));
</script>

<g
	class={className}
	data-mark="violin"
	data-orientation={horizontal ? 'horizontal' : 'vertical'}
	fill="none"
	stroke="currentColor"
>
	<g>
		{#each points as p, i (p.key)}
			{@render point(pointState, prefix + i, p as ChartPoint, names[i], paths[i])}
		{/each}
	</g>
</g>

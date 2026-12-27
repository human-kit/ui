<script lang="ts" generics="T">
	import { untrack } from 'svelte';
	import { channelName, read, type Channel } from '../internal/channel.js';
	import { round } from '../internal/path.js';
	import { point } from '../internal/point.svelte';
	import { clampTo, rectDistance, type Rect } from '../internal/rect.js';
	import { pointName, pointTable, type PointRow } from '../internal/texts.js';
	import { COUNT_WORD, SUMMARY_WORDS, useWords } from '../internal/words.js';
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
		side = 'both',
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
	const space = $derived(band.bandwidth || 40);
	/** The width of the widest place, from the line where the curve is zero. */
	const reach = $derived(
		side === 'both' ? (space * Math.min(Math.max(size, 0), 1)) / 2 : space * Math.max(size, 0)
	);
	/** The line where the curve is zero. With one side, it is at the other edge of the band. */
	const zero = (i: number) =>
		middle(i) + (side === 'both' ? 0 : ((side === 'start' ? 1 : -1) * Math.min(reach, space)) / 2);
	/** The directions of the curve: to the top or the left is -1. */
	const signs = $derived(side === 'both' ? [-1, 1] : [side === 'start' ? -1 : 1]);
	// One scale for all of the violins: the violins then have the same area.
	const peak = $derived(
		violins.reduce((max, v) => v.curve.reduce((m, p) => Math.max(m, p.density), max), 0) || 1
	);

	const bounds = $derived(
		violins.map(({ low, high }, i): Rect => {
			const [a, b] = [clampTo(along, low), clampTo(along, high)];
			const [start, length] = [Math.min(a, b), Math.abs(a - b)];
			const from = zero(i) + Math.min(signs[0], 0) * reach;
			const width = signs.length * reach;
			return horizontal
				? { x: start, y: from, width: length, height: width }
				: { x: from, y: start, width, height: length };
		})
	);

	/** The width of the curve at a value, between the two nearest positions of the curve. */
	function widthAt({ curve }: (typeof violins)[number], value: number) {
		const found = curve.findIndex((p) => p.value >= value);
		const next = found < 0 ? curve.length - 1 : Math.max(1, found);
		const [a, b] = [curve[next - 1], curve[next]];
		const part = b.value > a.value ? (value - a.value) / (b.value - a.value) : 0;
		return (reach * (a.density + (b.density - a.density) * part)) / peak;
	}

	/** The outline goes along one side and back on the other one. The line across is the median. */
	function outline(i: number) {
		const { curve, median, low, high } = violins[i];
		const center = zero(i);
		const at = (across: number, value: number) => {
			const position = [round(center + across), round(clampTo(along, value))];
			return (horizontal ? position.reverse() : position).join();
		};
		const edge = (sign: number) => curve.map((p) => at((sign * reach * p.density) / peak, p.value));
		const back = side === 'both' ? edge(1).reverse() : [at(0, high), at(0, low)];
		const width = widthAt(violins[i], median);
		const from = side === 'both' ? -width : 0;
		return `M${edge(signs[0]).join('L')}L${back.join('L')}ZM${at(from, median)}L${at(signs.at(-1)! * width, median)}`;
	}

	/**
	 * The distance from a position to a violin. The violins with one side can go over the one before,
	 * thus in the shape of a curve the last violin is the nearest one.
	 */
	function distance(i: number, px: number, py: number) {
		const away = rectDistance(bounds[i], px, py);
		if (away || side === 'both') return away;
		const [across, value] = horizontal ? [py, along.invert(px)] : [px, along.invert(py)];
		const height = (across - zero(i)) * signs[0];
		return height <= widthAt(violins[i], value) ? -1 - i : 0;
	}

	const words = useWords(ctx, { ...SUMMARY_WORDS, count: COUNT_WORD }, () => valueLabels);
	const labels = $derived(words());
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
			distance: (_, i, px, py) => distance(i, px, py),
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
	data-side={side}
	fill="none"
	stroke="currentColor"
>
	<g>
		{#each points as p, i (p.key)}
			{@render point(pointState, prefix + i, p as ChartPoint, names[i], paths[i])}
		{/each}
	</g>
</g>

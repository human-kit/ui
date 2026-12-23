<script lang="ts" generics="T">
	import { untrack } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { channelName, read, type Channel } from '../internal/channel.js';
	import { colorSteps } from '../internal/color-steps.js';
	import { hexagonDistance, hexagonPath, hexagons } from '../internal/hexbin.js';
	import { point } from '../internal/point.svelte';
	import { isValue } from '../internal/series.js';
	import { numberFormatter, pointName, pointTable, type PointRow } from '../internal/texts.js';
	import { COUNT_WORD, useWords } from '../internal/words.js';
	import { scaleColor } from '../scales/color.js';
	import {
		getChartPointState,
		useChartContext,
		type ChartPoint,
		type ChartTexts,
		type ChartValue
	} from '../root/context.js';
	import type { Scale } from '../scales/types.js';
	import type { ChartHexbinProps } from '../types.js';

	let {
		data,
		x,
		y,
		r = 12,
		valueLabel,
		valueFormat,
		domain,
		steps = 5,
		class: className = ''
	}: ChartHexbinProps<T> = $props();

	const ctx = useChartContext('Chart.Hexbin');
	const pointState = getChartPointState();

	const xChannel = $derived((x ?? ctx.x) as Channel<T, ChartValue> | undefined);
	const yChannel = $derived((y ?? ctx.y) as Channel<T, ChartValue> | undefined);

	// The rows with a position. The domains come from them, thus they do not read a scale.
	const rows = $derived.by(() => {
		const out: { index: number; x: ChartValue; y: ChartValue }[] = [];
		if (!xChannel || !yChannel) return out;
		data.forEach((datum, index) => {
			const [xv, yv] = [read(xChannel, datum, index), read(yChannel, datum, index)];
			if (isValue(xv) && isValue(yv)) out.push({ index, x: xv, y: yv });
		});
		return out;
	});

	const radius = $derived(Math.max(r, 1));
	// A hexagon near an end of a domain goes out of the plot: the margins keep it inside the chart.
	// The grid starts at the top left corner, thus a center can be out at the other two sides only.
	const needs = () => {
		const side = (radius * Math.sqrt(3)) / 2;
		return { top: radius, right: 2 * side, bottom: 2 * radius, left: side };
	};
	const reservation = untrack(() => ctx.reserve(needs()));
	$effect(() => reservation.unregister);
	$effect(() => reservation.update(needs()));
	const inDomain = ({ domain: [a, b] }: Scale, value: number) =>
		value >= Math.min(a, b) && value <= Math.max(a, b);

	// The hexagons are in pixels, thus they are regular at each size of the chart.
	const bins = $derived.by(() => {
		const { left, top } = ctx.margin;
		const positions = rows.map((row): [number, number] => {
			const [xv, yv] = [ctx.toX(row.x), ctx.toY(row.y)];
			// A row out of a domain from the consumer has no place in the plot.
			return inDomain(ctx.xScale, xv) && inDomain(ctx.yScale, yv)
				? [ctx.xScale(xv) - left, ctx.yScale(yv) - top]
				: [NaN, NaN];
		});
		return hexagons(positions, radius).map((hexagon) => ({
			...hexagon,
			x: hexagon.x + left,
			y: hexagon.y + top
		}));
	});

	/**
	 * The value at the center of a hexagon. It has no more digits than the size of the hexagon
	 * needs, thus a name is short and two hexagons do not have the same name.
	 */
	function center(scale: Scale, position: number, size: number) {
		const width = Math.abs(scale.invert(position + size / 2) - scale.invert(position - size / 2));
		const value = scale.invert(position);
		if (!(width > 0)) return value;
		const digits = Math.floor(Math.log10(width));
		const unit = 10 ** Math.abs(digits);
		return digits < 0 ? Math.round(value * unit) / unit : Math.round(value / unit) * unit;
	}

	type Cell = { point: ChartPoint<T>; x: number; y: number; count: number };
	// One group for each row of the grid. The root goes through the groups with the vertical arrows.
	const groups = $derived.by(() => {
		const out: Cell[][] = [];
		bins.forEach((bin, i) => {
			const { index } = rows[bin.members[0]];
			const cell = {
				point: {
					datum: data[index],
					index,
					key: `${bin.column},${bin.row}`,
					series: '',
					x: center(ctx.xScale, bin.x, radius * Math.sqrt(3)),
					y: center(ctx.yScale, bin.y, radius * 1.5)
				},
				x: bin.x,
				y: bin.y,
				count: bin.members.length
			};
			if (bin.row === bins[i - 1]?.row) out.at(-1)!.push(cell);
			else out.push([cell]);
		});
		return out;
	});
	const series = $derived(
		groups.map((group) => ({
			name: '',
			points: group.map((cell) => cell.point as ChartPoint),
			breaks: []
		}))
	);

	const words = useWords(ctx, { count: COUNT_WORD }, () => ({ count: valueLabel }));
	const countLabel = $derived(words().count);
	const format = $derived(numberFormatter(valueFormat, ctx.locale));
	const largest = $derived(bins.reduce((most, bin) => Math.max(most, bin.members.length), 0));
	// A position without a row has the value 0, thus the colors start there.
	const scale = $derived(colorSteps(domain ?? [0, largest], steps, [largest]));
	const colors = $derived(scale.colors);
	// Without a `domain`, the values of the steps come from the size of the plot. The server does not
	// know it: it draws the chart at a default width, and a part before this mark gave the scales
	// without its rows. Until the chart has its width, the legend has the same steps with no values,
	// thus no item of it comes or goes.
	const unsized = $derived(
		domain === undefined && rows.length > 0 && (ctx.fluid || (!browser && !largest))
	);

	const texts = ({ point: p, count }: Cell): ChartTexts => ({
		key: [ctx.xLabel, ctx.formatX(+p.x)].filter(Boolean).join(' '),
		values: [
			[ctx.yLabel ?? '', ctx.formatY(+p.y)],
			[countLabel, format(count)]
		]
	});

	const registration = ctx.register({
		read: () => series,
		extent: () => ({ x: rows.map((row) => row.x), y: rows.map((row) => row.y) }),
		anchor(row, i) {
			const cell = groups[row][i];
			return [cell.x, cell.y - radius, texts(cell)];
		},
		distance(row, i, px, py) {
			const cell = groups[row][i];
			return hexagonDistance(px - cell.x, py - cell.y, radius);
		},
		table: (rowHeader) =>
			pointTable(
				groups.flatMap((group) =>
					group.map((cell): PointRow => [
						cell.point as ChartPoint,
						{ ...texts(cell), key: ctx.formatX(+cell.point.x) }
					])
				),
				rowHeader ?? ctx.xLabel ?? channelName(xChannel, 'x'),
				'',
				channelName(yChannel, 'y')
			),
		steps: () => {
			if (!unsized) return scale.legend(format);
			const empty = scaleColor([0, 1], steps);
			return empty.steps.map(({ from, to }, step) => ({
				step,
				from: NaN,
				to: NaN,
				value: empty((from + to) / 2),
				label: '–'
			}));
		}
	});
	$effect(() => registration.unregister);
	const prefix = `chart-${ctx.instanceId}-${registration.id}`;

	// The attributes of the hexagons, made in one pass for each cause of a change.
	const names = $derived(
		groups.map((group) =>
			group.map((cell) => pointName(ctx, cell.point as ChartPoint, texts(cell)))
		)
	);
	const paths = $derived(
		groups.map((group) => group.map((cell) => hexagonPath(cell.x, cell.y, radius)))
	);
	const extras = $derived(
		groups.map((group) =>
			group.map(({ count }) => ({
				step: colors.step(count),
				style: `--value:${Math.round(colors(count) * 1000) / 1000}`
			}))
		)
	);
</script>

<g class={className} data-mark="hexbin" fill="currentColor">
	{#each groups as group, row (group[0].point.key)}
		<g data-row="">
			{#each group as cell, i (cell.point.key)}
				{@render point(
					pointState,
					`${prefix}-${row}-${i}`,
					cell.point as ChartPoint,
					names[row][i],
					paths[row][i],
					extras[row][i]
				)}
			{/each}
		</g>
	{/each}
</g>

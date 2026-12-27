<script lang="ts" generics="T">
	import { channelName, type Channel } from '../internal/channel.js';
	import {
		contourRings,
		densityAt,
		densityGrid,
		ringsPath,
		shareLevels
	} from '../internal/contour.js';
	import { point } from '../internal/point.svelte';
	import { groupRows } from '../internal/series.js';
	import { pointName, pointTable, type PointRow } from '../internal/texts.js';
	import {
		getChartPointState,
		useChartContext,
		type ChartPoint,
		type ChartSeries,
		type ChartTexts,
		type ChartValue
	} from '../root/context.js';
	import type { ChartContourProps } from '../types.js';

	let {
		data,
		x,
		y,
		series,
		name,
		levels = [0.25, 0.5, 0.75, 0.95],
		bandwidth,
		class: className = ''
	}: ChartContourProps<T> = $props();

	const ctx = useChartContext('Chart.Contour');
	const pointState = getChartPointState();

	const xChannel = $derived((x ?? ctx.x) as Channel<T, ChartValue> | undefined);
	const yChannel = $derived((y ?? ctx.y) as Channel<T, ChartValue> | undefined);
	// The domains come from these points, thus they do not read a scale.
	const rows = $derived(
		groupRows(data, xChannel, yChannel, (series ?? ctx.series) as Channel<T, string>, name)
	);

	// The largest region is the first one, thus the smaller ones are drawn on it.
	const shares = $derived(
		[...new Set(levels)].filter((level) => level > 0 && level <= 1).sort((a, b) => b - a)
	);

	// The regions of each series: the lines around them, and their bounds as values.
	const regions = $derived.by(() => {
		const { left, top, right, bottom } = ctx.margin;
		const [width, height] = [ctx.width - left - right, ctx.height - top - bottom];
		if (!(width > 0 && height > 0)) return [];
		return rows.flatMap((s) => {
			const positions = s.points
				.map((p) => [ctx.xScale(ctx.toX(p.x)) - left, ctx.yScale(ctx.toY(p.y)) - top] as const)
				// A row out of a domain from the consumer has no place in the plot.
				.filter(([px, py]) => px >= 0 && py >= 0 && px <= width && py <= height);
			if (!positions.length) return [];
			const grid = densityGrid(positions, width, height, bandwidth);
			const limits = shareLevels(grid, positions, shares);
			const parts = limits.map((limit) => {
				const rings = contourRings(grid, limit);
				const [xs, ys] = ([0, 1] as const).map((axis) =>
					rings
						.flat()
						.reduce(
							([low, high], position) => [
								Math.min(low, position[axis]),
								Math.max(high, position[axis])
							],
							[Infinity, -Infinity]
						)
				);
				return { limit, d: ringsPath(rings, left, top), x: xs, y: ys };
			});
			return [{ name: s.name, datum: s.points[0].datum, grid, parts }];
		});
	});

	const percent = $derived(
		new Intl.NumberFormat(ctx.locale, { style: 'percent', maximumFractionDigits: 1 })
	);
	/** The values at the two ends of a region, from the smaller to the larger one. */
	const ends = (axis: 'x' | 'y', region: readonly number[]) => {
		const scale = axis === 'x' ? ctx.xScale : ctx.yScale;
		const start = axis === 'x' ? ctx.margin.left : ctx.margin.top;
		const format = axis === 'x' ? ctx.formatX : ctx.formatY;
		// The end of a region is not a value of the data: digits below a pixel say nothing.
		const values = region
			.map((position) => {
				const pixel = Math.abs(scale.invert(position + start + 1) - scale.invert(position + start));
				const unit = 10 ** Math.floor(Math.log10(pixel || 1));
				const value = scale.invert(position + start);
				return unit < 1
					? Math.round(value * (1 / unit)) / (1 / unit)
					: Math.round(value / unit) * unit;
			})
			.sort((a, b) => a - b);
		return values.map(format).join(' – ');
	};

	const groups = $derived(
		regions.map(({ name, datum, parts }): ChartSeries<T> => ({
			name,
			breaks: [],
			points: parts.map(({ x: [x0, x1], y: [y0, y1] }, i) => ({
				datum,
				index: i,
				key: shares[i],
				series: name,
				x: ctx.xScale.invert((x0 + x1) / 2 + ctx.margin.left),
				y: ctx.yScale.invert((y0 + y1) / 2 + ctx.margin.top)
			}))
		}))
	);
	const texts = (si: number, i: number, xName = '', yName = ''): ChartTexts => ({
		key: percent.format(shares[i]),
		values: [
			[ctx.xLabel ?? xName, ends('x', regions[si].parts[i].x)],
			[ctx.yLabel ?? yName, ends('y', regions[si].parts[i].y)]
		]
	});

	const registration = ctx.register({
		read: () => groups as ChartSeries[],
		extent: () => ({
			x: rows.flatMap((s) => s.points.map((p) => p.x)),
			y: rows.flatMap((s) => s.points.map((p) => p.y))
		}),
		anchor(si, i) {
			const { x: xs, y: ys } = regions[si].parts[i];
			return [(xs[0] + xs[1]) / 2 + ctx.margin.left, ys[0] + ctx.margin.top, texts(si, i)];
		},
		// The dots of a different mark are often on the regions. Thus a region is not nearer than a
		// dot 8 pixels away, and the smallest region is the nearest one.
		distance(si, i, px, py) {
			const { grid, parts } = regions[si];
			const position = [px - ctx.margin.left, py - ctx.margin.top] as const;
			return densityAt(grid, position) >= parts[i].limit ? 64 - i : Infinity;
		},
		table: (rowHeader) =>
			pointTable(
				groups.flatMap((s, si) =>
					s.points.map((p, i): PointRow => [
						p as ChartPoint,
						texts(si, i, channelName(xChannel, 'x'), channelName(yChannel, 'y'))
					])
				),
				rowHeader ?? '%',
				channelName(series ?? ctx.series, 'series')
			),
		steps: () =>
			shares.map((share, step) => ({
				step,
				from: share,
				to: share,
				value: 1 - share,
				label: percent.format(share)
			}))
	});
	$effect(() => registration.unregister);
	const prefix = `chart-${ctx.instanceId}-${registration.id}`;

	const names = $derived(
		groups.map((s, si) => s.points.map((p, i) => pointName(ctx, p as ChartPoint, texts(si, i))))
	);
	const extras = $derived(
		shares.map((share, step) => ({
			step,
			style: `--value:${Math.round((1 - share) * 1000) / 1000}`
		}))
	);
</script>

<g class={className} data-mark="contour" fill="currentColor" fill-rule="evenodd">
	{#each groups as s, si (s.name)}
		<g role="group" aria-label={s.name || undefined} data-series={s.name || undefined}>
			{#each s.points as p, i (p.key)}
				{@render point(
					pointState,
					`${prefix}-${si}-${i}`,
					p as ChartPoint,
					names[si][i],
					regions[si].parts[i].d,
					extras[i]
				)}
			{/each}
		</g>
	{/each}
</g>

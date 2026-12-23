<script lang="ts" generics="T">
	import { dev } from '../../internal/environment.js';
	import { channelName, read, type Channel } from '../internal/channel.js';
	import { round, placed } from '../internal/path.js';
	import { point } from '../internal/point.svelte';
	import { clampTo, rectDistance, rectPath, type Rect } from '../internal/rect.js';
	import { groupRows, inDataOrder } from '../internal/series.js';
	import {
		axisText,
		pointName,
		pointRows,
		pointTable,
		rangeText,
		toNumber
	} from '../internal/texts.js';
	import {
		getChartPointState,
		useChartContext,
		type ChartPoint,
		type ChartSeries,
		type ChartTexts,
		type ChartValue
	} from '../root/context.js';
	import type { ChartSpanProps } from '../types.js';

	let {
		data,
		x,
		y,
		series,
		key,
		name,
		start,
		end,
		valueLabel = '',
		label,
		size = 1,
		radius = 0,
		category,
		connectors = false,
		class: className = ''
	}: ChartSpanProps<T> = $props();

	const ctx = useChartContext('Chart.Span');
	const pointState = getChartPointState();

	const xChannel = $derived((x ?? ctx.x) as Channel<T, ChartValue> | undefined);
	const yChannel = $derived((y ?? ctx.y) as Channel<T, ChartValue> | undefined);

	// Categories on the y axis make horizontal spans, as they make horizontal bars.
	const horizontal = $derived(
		!!yChannel && data.some((row, i) => typeof read(yChannel, row, i) === 'string')
	);

	// The value of a point is the end of its span. A row without its two ends has no span.
	const groups = $derived.by(() => {
		const value = (row: T, i: number) =>
			Number.isFinite(toNumber(read(start, row, i))) ? read(end, row, i) : null;
		return groupRows(
			data,
			horizontal ? value : xChannel,
			horizontal ? yChannel : value,
			(series ?? ctx.series) as Channel<T, string> | undefined,
			name,
			(key ?? ctx.key) as Channel<T, ChartValue> | undefined
		);
	});
	const starts = $derived(groups.map((s) => s.points.map((p) => read(start, p.datum, p.index)!)));
	const ends = $derived(groups.map((s) => s.points.map((p) => (horizontal ? p.x : p.y))));

	const band = $derived(horizontal ? ctx.yScale : ctx.xScale);
	const values = $derived(horizontal ? ctx.xScale : ctx.yScale);
	const place = (p: ChartPoint<T>) => band(horizontal ? ctx.toY(p.y) : ctx.toX(p.x));
	/** The position of a value. A span does not go out of the plot. */
	const along = (value: ChartValue) => clampTo(values, +value);

	$effect(() => {
		if (dev && groups.length && band.kind !== 'band') {
			const axis = horizontal ? 'y' : 'x';
			console.warn(
				`Chart.Span: the ${axis} scale has no bands. Import \`scaleBand\` from "@human-kit/ui/chart/scales/band" and give \`${axis}Scale={{ type: scaleBand }}\`.`
			);
		}
	});

	const boxes = $derived(
		groups.map((s, si) =>
			s.points.map((p, i): Rect => {
				const across = band.bandwidth * Math.min(Math.max(size, 0), 1);
				const from = place(p) - across / 2;
				const [a, b] = [along(starts[si][i]), along(ends[si][i])];
				const [low, length] = [Math.min(a, b), Math.abs(b - a)];
				return horizontal
					? { x: low, y: from, width: length, height: across }
					: { x: from, y: low, width: across, height: length };
			})
		)
	);

	const format = (value: ChartValue) => (horizontal ? ctx.formatX(+value) : ctx.formatY(+value));
	const placeLabel = $derived(horizontal ? ctx.yLabel : ctx.xLabel);
	const placeText = (p: ChartPoint<T>) =>
		horizontal ? ctx.formatY(ctx.toY(p.y)) : ctx.formatX(ctx.toX(p.x));
	function texts(si: number, i: number): ChartTexts {
		const p = groups[si].points[i];
		return {
			key: placeLabel ? `${placeLabel} ${placeText(p)}` : placeText(p),
			values: [
				[valueLabel, label ? label(p.datum) : `${format(starts[si][i])} – ${format(ends[si][i])}`]
			]
		};
	}

	const registration = ctx.register({
		read: () => groups as ChartSeries[],
		extent() {
			const places = inDataOrder(groups).map((p) => (horizontal ? p.y : p.x));
			const spans = [...starts.flat(), ...ends.flat()] as ChartValue[];
			return horizontal ? { x: spans, y: places } : { x: places, y: spans };
		},
		anchor(si, i) {
			const box = boxes[si][i];
			return [box.x + box.width / 2, box.y, texts(si, i)];
		},
		distance: (si, i, px, py) => rectDistance(boxes[si][i], px, py),
		horizontal: () => horizontal,
		table: (rowHeader) =>
			pointTable(
				pointRows(
					groups,
					(si, i, p) => ({ ...texts(si, i), key: placeText(p) }),
					// `label` is for a row with a span. This row shows the end that it has.
					({ datum, index, x: xv, y: yv }) => ({
						key: axisText(ctx, horizontal ? 'y' : 'x', horizontal ? yv : xv),
						values: [
							[
								valueLabel,
								rangeText(
									...([start, end].map((channel) =>
										axisText(ctx, horizontal ? 'x' : 'y', read(channel, datum as T, index))
									) as [string, string])
								)
							]
						]
					})
				),
				rowHeader ??
					placeLabel ??
					(horizontal ? channelName(yChannel, 'y') : channelName(xChannel, 'x')),
				channelName(series ?? ctx.series, 'series'),
				`${channelName(start, 'start')} – ${channelName(end, 'end')}`
			)
	});
	$effect(() => registration.unregister);
	const prefix = `chart-${ctx.instanceId}-${registration.id}`;

	// The attributes of the spans, made in one pass for each cause of a change.
	const names = $derived(
		groups.map((s, si) => s.points.map((p, i) => pointName(ctx, p as ChartPoint, texts(si, i))))
	);
	const extras = $derived(
		groups.map((s, si) =>
			s.points.map((p, i) => {
				const change = +ends[si][i] - +starts[si][i];
				return {
					category: (category && read(category, p.datum, p.index)) ?? undefined,
					direction: change > 0 ? 'up' : change < 0 ? 'down' : 'same'
				};
			})
		)
	);

	// A line from the end of each span to the next category, at the value of the end. The order is
	// the order of the bands, thus the line also goes from one series to the next.
	const line = $derived.by(() => {
		if (!connectors) return '';
		const all = boxes
			.flatMap((group, si) => group.map((box, i) => ({ box, at: round(along(ends[si][i])) })))
			.sort((a, b) => (horizontal ? a.box.y - b.box.y : a.box.x - b.box.x));
		let d = '';
		for (let i = 1; i < all.length; i++) {
			const [{ box: a, at }, { box: b }] = [all[i - 1], all[i]];
			d += horizontal
				? `M${at},${round(a.y + a.height)}V${round(b.y)}`
				: `M${round(a.x + a.width)},${at}H${round(b.x)}`;
		}
		return d;
	});
</script>

<g
	class={className}
	data-mark="span"
	data-orientation={horizontal ? 'horizontal' : 'vertical'}
	fill="currentColor"
>
	{#if connectors}
		<path d={placed(line)} stroke="currentColor" aria-hidden="true" data-connectors="" />
	{/if}
	{#each groups as s, si (s.name)}
		<g role="group" aria-label={s.name || undefined} data-series={s.name || undefined}>
			{#each s.points as p, i (p.key)}
				{@render point(
					pointState,
					`${prefix}-${si}-${i}`,
					p as ChartPoint,
					names[si][i],
					rectPath(boxes[si][i], radius),
					extras[si][i]
				)}
			{/each}
		</g>
	{/each}
</g>

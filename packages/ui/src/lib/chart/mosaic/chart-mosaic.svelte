<script lang="ts" generics="T">
	import { untrack } from 'svelte';
	import { dev } from '../../internal/environment.js';
	import { shareFormat } from '../internal/number.js';
	import { channelName, read, type Channel } from '../internal/channel.js';
	import { createLabelSize } from '../internal/label-size.svelte.js';
	import { round } from '../internal/path.js';
	import { point } from '../internal/point.svelte';
	import { rectDistance, rectPath, type Rect } from '../internal/rect.js';
	import {
		groupRows,
		hasSize,
		inDataOrder,
		isValue,
		onlyDrawn,
		withMissing
	} from '../internal/series.js';
	import { axisText, numberFormatter, pointName, pointRows } from '../internal/texts.js';
	import {
		getChartPoints,
		useChartContext,
		type ChartPoint,
		type ChartSeries,
		type ChartTexts,
		type ChartValue
	} from '../root/context.js';
	import type { ChartMosaicProps } from '../types.js';

	let {
		data,
		x,
		y,
		series,
		key,
		name,
		valueLabel = '',
		valueFormat,
		gap = 2,
		labels = true,
		class: className = ''
	}: ChartMosaicProps<T> = $props();

	const ctx = useChartContext('Chart.Mosaic');
	const pointState = getChartPoints();

	const yChannel = $derived((y ?? ctx.y) as Channel<T, ChartValue> | undefined);
	// A negative value is not a part of a whole. The domains come from these points.
	const rows = $derived.by(() => {
		const out = groupRows(
			data,
			(x ?? ctx.x) as Channel<T, ChartValue> | undefined,
			yChannel,
			(series ?? ctx.series) as Channel<T, string> | undefined,
			name,
			(key ?? ctx.key) as Channel<T, ChartValue> | undefined
		);
		return onlyDrawn(out, hasSize);
	});
	$effect(() => {
		if (!dev) return;
		if (yChannel && data.some((row, i) => Number(read(yChannel, row, i)) < 0)) {
			console.warn('Chart.Mosaic: a negative value has no area.');
		}
		if (rows.length && ctx.xScale.kind !== 'band') {
			console.warn(
				'Chart.Mosaic: the x scale has no bands. Import `scaleBand` from "@human-kit/ui/chart/scales/band" and give `xScale={{ type: scaleBand }}`.'
			);
		}
	});
	const groups = $derived(
		withMissing(
			rows.map((s) => ({
				...s,
				points: [...s.points].sort((a, b) => ctx.toX(a.x) - ctx.toX(b.x))
			})),
			rows
		)
	);

	/** The columns, by the index of their category: the total, and the part of all of the values. */
	const columnsIn = (left: number, right: number) => {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a scratch map for one pass.
		const totals = new Map<number, number>();
		for (const p of groups.flatMap((s) => s.points)) {
			const index = ctx.toX(p.x);
			totals.set(index, (totals.get(index) ?? 0) + +p.y);
		}
		const all = [...totals.values()].reduce((sum, total) => sum + total, 0);
		const space = Math.max(0, ctx.width - left - right);
		let start = left;
		return new Map(
			[...totals]
				.sort(([a], [b]) => a - b)
				.map(([index, total]) => {
					const share = all ? total / all : 0;
					const column = { total, share, x: start, width: share * space };
					start += column.width;
					return [index, column] as const;
				})
		);
	};
	const columns = $derived(columnsIn(ctx.margin.left, ctx.margin.right));

	const boxes = $derived.by(() => {
		// The first series is at the top of each column, thus the next series is below.
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a scratch map for one pass.
		const tops = new Map<number, number>();
		return groups.map((s) =>
			s.points.map((p): Rect & { share: number } => {
				const index = ctx.toX(p.x);
				const column = columns.get(index)!;
				const share = column.total ? +p.y / column.total : 0;
				const from = tops.get(index) ?? 1;
				tops.set(index, from - share);
				const [a, b] = [ctx.yScale(from), ctx.yScale(from - share)];
				const [top, height] = [Math.min(a, b), Math.abs(b - a)];
				// Half of the space is on each side. A small part keeps half of its size.
				const [dx, dy] = [column.width, height].map((size) =>
					Math.min(Math.max(gap, 0) / 2, size / 4)
				);
				return {
					share,
					x: column.x + dx,
					y: top + dy,
					width: column.width - 2 * dx,
					height: height - 2 * dy
				};
			})
		);
	});

	const percent = $derived(shareFormat(ctx.locale, 1));
	const format = $derived(numberFormatter(valueFormat, ctx.locale));
	// The width of a column is data, thus the name of the category has its share.
	const columnText = (p: { x: ChartValue }) =>
		`${ctx.formatX(ctx.toX(p.x))} (${percent(columns.get(ctx.toX(p.x))!.share)})`;
	const texts = (si: number, i: number): ChartTexts => {
		const p = groups[si].points[i];
		return {
			key: [ctx.xLabel, columnText(p)].filter(Boolean).join(' '),
			values: [
				[valueLabel, format(+p.y)],
				['', percent(boxes[si][i].share)]
			]
		};
	};

	const registration = ctx.register({
		read: () => groups as ChartSeries[],
		// The y axis has the shares of a column, from 0 to 1.
		extent: () => ({ x: inDataOrder(rows).map((p) => p.x), y: rows.length ? [0, 1] : [] }),
		anchor(si, i) {
			const box = boxes[si][i];
			return [box.x + box.width / 2, box.y, texts(si, i)];
		},
		distance: (si, i, px, py) => rectDistance(boxes[si][i], px, py),
		table(rowHeader) {
			const all = pointRows(
				groups,
				(si, i, p) => ({ key: columnText(p), values: texts(si, i).values }),
				// A row without an area shows its value, but not a share.
				({ x: xv, y: yv }) => ({
					key:
						isValue(xv) && columns.has(ctx.toX(xv))
							? columnText({ x: xv })
							: axisText(ctx, 'x', xv),
					values: [
						['', isValue(yv) ? format(+yv) : ''],
						['', '']
					]
				})
			);
			const named = all.some(([p]) => p.series);
			return {
				head: [
					rowHeader ?? ctx.xLabel ?? channelName(x ?? ctx.x, 'x'),
					...(named ? [channelName(series ?? ctx.series, 'series')] : []),
					valueLabel || channelName(yChannel, 'y'),
					'%'
				],
				rows: all.map(([point, { key, values }]) => ({
					point,
					header: key || undefined,
					cells: [
						...(key ? [] : ['']),
						...(named ? [point.series] : []),
						...values.map(([, text]) => text)
					].map((text): [string] => [text])
				}))
			};
		}
	});
	$effect(() => registration.unregister);
	const prefix = `chart-${ctx.instanceId}-${registration.id}`;

	const names = $derived(
		groups.map((s, si) => s.points.map((p, i) => pointName(ctx, p as ChartPoint, texts(si, i))))
	);
	const paths = $derived(boxes.map((s) => s.map((box) => rectPath(box))));

	// The names of the categories are below the columns: an x axis has bands of one width.
	const labelTexts = $derived([...columns.keys()].map((index) => ctx.formatX(index)));
	let labelsGroup: SVGGElement | null = $state.raw(null);
	const size = createLabelSize(
		() => labelsGroup,
		() => labelTexts
	);
	const LINE = 16;
	/**
	 * The place of each name: its middle, and its line. A name that is wider than its column is on a
	 * second line, where it can go below the next columns. A name without room there is hidden.
	 */
	const placesIn = (
		of: typeof columns,
		textOf: (index: number) => string,
		left: number,
		right: number
	) => {
		let end = left;
		return [...of].map(([index, column]) => {
			const text = textOf(index);
			const x = column.x + column.width / 2;
			if (size.fits(text, column.width, 24)) return { x, line: 0 };
			const half = size.width(text) / 2;
			const from = Math.max(end, Math.min(x, ctx.width - right - half) - half);
			// The name must stay below its column.
			if (end + half * 2 > ctx.width - right || from > column.x + column.width) {
				return { x, line: -1 };
			}
			end = from + half * 2;
			return { x: from + half, line: 1 };
		});
	};
	const labelPlaces = $derived(
		placesIn(columns, (index) => ctx.formatX(index), ctx.margin.left, ctx.margin.right)
	);
	const needs = (places = labelPlaces) => ({
		bottom: labels ? 24 + (places.some(({ line }) => line === 1) ? LINE : 0) : 0
	});
	const reservation = untrack(() => ctx.reserve({ bottom: labels ? 24 : 0 }));
	// A server runs no effect: it asks for the space of a second line when the sides are known.
	// The names as they are: a format reads the scales, and thus the margins that this asks for.
	const nameOf = (index: number) =>
		String(groups.flatMap((s) => s.points).find((p) => ctx.toX(p.x) === index)?.x);
	ctx.server?.need((left, right) => needs(placesIn(columnsIn(left, right), nameOf, left, right)));
	$effect(() => reservation.unregister);
	$effect(() => reservation.update(needs()));
</script>

<g class={className} data-mark="mosaic" fill="currentColor">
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
	{#if labels}
		<!-- The names of the points already have the categories. -->
		<g bind:this={labelsGroup} aria-hidden="true" data-mosaic-labels="" text-anchor="middle">
			{#each labelPlaces as { x, line }, i (i)}
				<text
					x={round(x)}
					y={round(ctx.height - ctx.margin.bottom + LINE * (1 + Math.max(line, 0)))}
					style:transform-origin={ctx.origin(
						round(x),
						round(ctx.height - ctx.margin.bottom + LINE * (1 + Math.max(line, 0)))
					)}
					visibility={line < 0 ? 'hidden' : undefined}
				>
					{labelTexts[i]}
				</text>
			{/each}
		</g>
	{/if}
</g>

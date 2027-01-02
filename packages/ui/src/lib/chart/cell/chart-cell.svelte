<script lang="ts" generics="T">
	import { dev } from '../../internal/environment.js';
	import { channelName, read, type Channel } from '../internal/channel.js';
	import { colorSteps } from '../internal/color-steps.js';
	import { placed, round } from '../internal/path.js';
	import { point } from '../internal/point.svelte';
	import { rectDistance, rectPath } from '../internal/rect.js';
	import { inPlace, isValue, stackKey, uniqueKeys } from '../internal/series.js';
	import { axisText, numberFormatter, pointName } from '../internal/texts.js';
	import {
		getChartPoints,
		useChartContext,
		type ChartPoint,
		type ChartTexts,
		type ChartValue
	} from '../root/context.js';
	import { extent } from '../scales/color.js';
	import type { ChartCellProps } from '../types.js';

	let {
		data,
		x,
		y,
		key,
		value,
		valueLabel = '',
		valueFormat,
		domain,
		steps = 5,
		label,
		labels = false,
		radius = 0,
		class: className = ''
	}: ChartCellProps<T> = $props();

	const ctx = useChartContext('Chart.Cell');
	const pointState = getChartPoints();

	type Cell = { point: ChartPoint<T>; value: number };

	// A number can be a category, for example an hour of the day. A band scale has only names.
	const category = (v: ChartValue) => (typeof v === 'number' ? String(v) : v);

	// The cells in the order of the data. The domains come from them, thus they do not read a scale.
	const cells = $derived.by(() => {
		const [xc, yc, kc] = [x ?? ctx.x, y ?? ctx.y, key ?? ctx.key] as Channel<T, ChartValue>[];
		const out: Cell[] = [];
		if (!xc || !yc) return out;
		data.forEach((datum, index) => {
			const [xv, yv, v] = [
				read(xc, datum, index),
				read(yc, datum, index),
				read(value, datum, index)
			];
			if (!isValue(xv) || !isValue(yv) || typeof v !== 'number' || !Number.isFinite(v)) return;
			const id = kc ? (read(kc, datum, index)?.valueOf() as string | number) : index;
			out.push({ point: { datum, index, key: id, series: '', x: xv, y: yv }, value: v });
		});
		uniqueKeys(out.map((cell) => cell.point));
		return out;
	});

	const at = (p: ChartPoint) => [ctx.toX(category(p.x)), ctx.toY(category(p.y))] as const;

	// One group per row, in the order of the y scale, with its cells in the order of the x scale.
	// The root goes through the groups with the vertical arrows, thus the arrows move in the grid.
	const rows = $derived.by(() => {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a scratch map for one pass.
		const out = new Map<number, (Cell & { column: number })[]>();
		for (const cell of cells) {
			const [column, row] = at(cell.point as ChartPoint);
			const group = out.get(row);
			if (group) group.push({ ...cell, column });
			else out.set(row, [{ ...cell, column }]);
		}
		return [...out]
			.sort(([a], [b]) => a - b)
			.map(([, group]) => group.sort((a, b) => a.column - b.column));
	});
	const series = $derived(
		rows.map((group) => ({ name: '', points: group.map((cell) => cell.point), breaks: [] }))
	);

	$effect(() => {
		if (!dev || !cells.length) return;
		if (ctx.xScale.kind !== 'band' || ctx.yScale.kind !== 'band') {
			console.warn(
				'Chart.Cell: a cell needs two band scales. Import `scaleBand` from "@human-kit/ui/chart/scales/band" and give `xScale={{ type: scaleBand }}` and `yScale={{ type: scaleBand }}`.'
			);
		}
		if (rows.some((group) => group.some((cell, i) => cell.column === group[i - 1]?.column))) {
			console.warn(
				'Chart.Cell: two rows have the same x and y values. Their cells are one on the other. Add the values before you give them to the chart.'
			);
		}
	});

	const scale = $derived.by(() => {
		const values = cells.map((cell) => cell.value);
		return colorSteps(domain ?? extent(values), steps, values);
	});
	const colors = $derived(scale.colors);
	const format = $derived(numberFormatter(valueFormat, ctx.locale));

	function texts(cell: Cell): ChartTexts {
		const p = cell.point as ChartPoint;
		const [column, row] = at(p);
		const position = [
			[ctx.xLabel, ctx.formatX(column)],
			[ctx.yLabel, ctx.formatY(row)]
		];
		return {
			key: label
				? label(cell.point.datum)
				: position.map((part) => part.filter(Boolean).join(' ')).join(', '),
			values: [[valueLabel, format(cell.value)]]
		};
	}

	function box(p: ChartPoint) {
		const [column, row] = at(p);
		const [width, height] = [ctx.xScale.bandwidth, ctx.yScale.bandwidth];
		return { x: ctx.xScale(column) - width / 2, y: ctx.yScale(row) - height / 2, width, height };
	}

	const registration = ctx.register({
		read: () => series,
		extent: () => ({
			x: cells.map((cell) => category(cell.point.x)),
			y: cells.map((cell) => category(cell.point.y))
		}),
		anchor(r, i) {
			const cell = rows[r][i];
			const { x, y, width } = box(cell.point as ChartPoint);
			return [x + width / 2, y, texts(cell)];
		},
		distance(r, i, px, py) {
			return rectDistance(box(rows[r][i].point as ChartPoint), px, py);
		},
		// One row for each category of y, and one column for each category of x, as on the screen.
		table(rowHeader) {
			// A category without a cell has no place on its axis, but the table has its row or column.
			const names = (channel: Channel<T, ChartValue>, place: (v: ChartValue) => number) => {
				const all = data.map((row, i) => read(channel, row, i)).filter(isValue);
				return inPlace([...new Map(all.map((v) => [stackKey(v), category(v)])).values()], place);
			};
			const [xc, yc] = [x ?? ctx.x, y ?? ctx.y] as Channel<T, ChartValue>[];
			const id = (column: ChartValue, row: ChartValue) =>
				JSON.stringify([column, row].map((v) => stackKey(category(v))));
			const found = new Map(cells.map((cell) => [id(cell.point.x, cell.point.y), cell]));
			const columns = xc ? names(xc, ctx.toX) : [];
			return {
				head: [
					rowHeader ?? ctx.yLabel ?? channelName(yc, 'y'),
					...columns.map((column) => axisText(ctx, 'x', column))
				],
				rows: (yc ? names(yc, ctx.toY) : []).map((row) => ({
					header: axisText(ctx, 'y', row),
					cells: columns.map((column) => {
						const cell = found.get(id(column, row));
						return cell ? [format(cell.value), cell.point as ChartPoint] : [''];
					})
				}))
			};
		},
		steps: () => scale.legend(format)
	});
	$effect(() => registration.unregister);
	const prefix = `chart-${ctx.instanceId}-${registration.id}`;

	// The attributes of the cells, made in one pass for each cause of a change: thus a cell has no
	// reactive value of its own, and a new size does not write the names again.
	const names = $derived(
		rows.map((group) => group.map((c) => pointName(ctx, c.point as ChartPoint, texts(c))))
	);
	const paths = $derived(
		rows.map((group) => group.map((c) => rectPath(box(c.point as ChartPoint), radius)))
	);
	const extras = $derived(
		rows.map((group) =>
			group.map((c) => ({
				step: colors.step(c.value),
				style: `--value:${Math.round(colors(c.value) * 1000) / 1000}`
			}))
		)
	);

	// The labels are all shown or all hidden: a grid with some of its values is not clear. Only
	// the longest one is measured.
	const labelTexts = $derived(
		labels
			? rows.map((group) =>
					group.map((c) =>
						typeof labels === 'function' ? labels(c.point, c.value) : format(c.value)
					)
				)
			: []
	);
	let labelsGroup: SVGGElement | null = $state.raw(null);
	let labelSize = $state.raw([0, 0]);
	$effect(() => {
		if (!labelsGroup) return;
		let longest = 0;
		const all = labelTexts.flat();
		all.forEach((text, i) => {
			if (text.length > all[longest].length) longest = i;
		});
		const element = labelsGroup.children[longest] as SVGTextElement | undefined;
		if (!element) return;
		const size = element.getBBox();
		if (size.width !== labelSize[0] || size.height !== labelSize[1]) {
			labelSize = [size.width, size.height];
		}
	});
	const fits = $derived(
		labelSize[0] + 2 <= ctx.xScale.bandwidth && labelSize[1] <= ctx.yScale.bandwidth
	);
</script>

<g class={className} data-mark="cell" fill="currentColor">
	<!-- The category is the key of a row, not its place: a row that moves keeps its cells. -->
	{#each rows as group, r (stackKey(category(group[0].point.y)))}
		<g role="group" aria-label={ctx.formatY(at(group[0].point as ChartPoint)[1])} data-row="">
			{#each group as cell, i (cell.point.key)}
				{@render point(
					pointState,
					`${prefix}-${r}-${i}`,
					cell.point as ChartPoint,
					names[r][i],
					paths[r][i],
					extras[r][i]
				)}
			{/each}
		</g>
	{/each}
	{#if labels}
		<!-- The names of the cells already say their values: the labels are for the eye only. -->
		<g
			bind:this={labelsGroup}
			aria-hidden="true"
			data-cell-labels=""
			text-anchor="middle"
			visibility={fits ? undefined : 'hidden'}
		>
			{#each rows as group, r (r)}{#each group as cell, i (i)}{@const place = box(
						cell.point as ChartPoint
					)}<text
						x={placed(round(place.x + place.width / 2))}
						y={placed(round(place.y + place.height / 2))}
						visibility={placed(place.x + place.y) === undefined ? 'hidden' : undefined}
						style:transform-origin={placed(place.x + place.y) === undefined
							? undefined
							: ctx.origin(round(place.x + place.width / 2), round(place.y + place.height / 2))}
						dy="0.32em"
						data-step={extras[r][i].step}
						data-cell-label=""
					>
						{labelTexts[r][i]}
					</text>{/each}{/each}
		</g>
	{/if}
</g>

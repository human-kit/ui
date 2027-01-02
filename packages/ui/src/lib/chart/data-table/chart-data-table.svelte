<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { channelName } from '../internal/channel.js';
	import { inDataOrder, isValue } from '../internal/series.js';
	import {
		useChartContext,
		type ChartContext,
		type ChartMissing,
		type ChartPoint
	} from '../root/context.js';
	import type { ChartDataTableProps } from '../types.js';

	let {
		visibility = 'screen-reader',
		caption,
		rowHeader,
		class: className = '',
		...restProps
	}: ChartDataTableProps = $props();

	const ctx = useChartContext('Chart.DataTable');
	if (!browser) ctx.server?.list();

	/** A point, or a row of the data without one. */
	type Item = ChartMissing;
	/** The text of a cell, and the point that it shows. */
	type Cell = [text?: string, point?: Item];
	type Row = { header?: string; cells: Cell[]; point?: Item };
	/** An axis: the header of its column, the field of a point, and the functions of its values. */
	type Axis = [string, 'x' | 'y', ChartContext['toX'], ChartContext['formatX']];

	const table = $derived.by((): { head: string[]; rows: Row[] } => {
		const { marks } = ctx;
		// A mark that only adds notes to the points of the others does not make the table.
		const first = marks.find((mark) => !mark.note);
		// A mark whose points hold other values than an x and a y value makes its own table.
		if (first?.table) return first.table(rowHeader);

		const axes: Axis[] = [
			[ctx.xLabel ?? channelName(ctx.x, 'x'), 'x', ctx.toX, ctx.formatX],
			[ctx.yLabel ?? channelName(ctx.y, 'y'), 'y', ctx.toY, ctx.formatY]
		];
		// The rows follow the axis of the categories: x, or y for a mark with horizontal bars.
		if (first?.horizontal?.()) axes.reverse();
		const [keys, values] = axes;
		/** The key of a value and its text: a number, or the name of a category that no point has. */
		const read = ([, field, toNumber, format]: Axis, item: Item): [(string | number)?, string?] => {
			const value = item[field];
			if (!isValue(value)) return [];
			const n = toNumber(value);
			const key = isNaN(n) ? (value as string) : n;
			return [key, format(key)];
		};
		/** The text of the value. The notes of the other marks, for example an interval, go after it. */
		const valueText = (item: Item) => {
			const [value, text] = read(values, item);
			if (value === undefined) return;
			// A row without a key has no place on the axis, thus no mark has a note for it.
			const notes = isValue(item[keys[1]])
				? marks.flatMap((mark) => mark.note?.(item as ChartPoint) ?? [])
				: [];
			return [text, ...notes.flat()].join(' ');
		};

		// A mark of single points, as the dot mark, makes one row per point, in the order of the
		// keyboard. No column identifies a row, thus the rows have no header cell. The keyboard does
		// not go to a row without a point, thus these come last.
		if (first?.list) {
			const items: Item[] = [
				...ctx.entries.flatMap((entry) => entry.points),
				...marks.flatMap((mark) => mark.read().missing ?? [])
			];
			// Without series, the first column goes.
			const from = +!items.some((item) => item.series);
			return {
				head: [rowHeader ?? channelName(ctx.series, 'series'), keys[0], values[0]].slice(from),
				rows: items.map((item): Row => ({
					point: item,
					cells: [item.series, read(keys, item)[1], valueText(item)]
						.slice(from)
						.map((text): Cell => [text])
				}))
			};
		}

		// A row per key value and a column per series. Two marks with one series name make one column,
		// with the points of the first one. The names have the order of the legend.
		type Line = { at: number; header?: string; cells: Map<string, Cell> };
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a scratch map for one pass.
		const lines = new Map<unknown, Line>();
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a scratch set for one pass.
		const names = new Set<string>();
		for (const mark of marks) {
			const series = mark.read();
			const known = [...names];
			for (const { name } of series) names.add(name);
			// The place of a row is its value. A category that no point has, and a row without a key,
			// have none: they stay after the row before them in the data.
			let at = -Infinity;
			for (const item of inDataOrder<Item>([...series, { points: series.missing ?? [] }])) {
				if (known.includes(item.series)) continue;
				names.add(item.series);
				const [key, header] = read(keys, item);
				if (typeof key === 'number') at = key;
				const id = key ?? item;
				const line = lines.get(id) ?? { at, header, cells: new Map() };
				lines.set(id, line);
				const text = valueText(item);
				if (text !== undefined) line.cells.set(item.series, [text, item]);
			}
		}
		// A mark of parts of a whole has one series, and a column with the share of each part. Its
		// row holds the selection, as a row of one point does.
		const share = first?.share;
		return {
			head: [
				rowHeader ?? keys[0],
				// One series without a name has the name of the value channel as its column header.
				...[...names].map((name) => name || values[0]),
				...(share ? ['%'] : [])
			],
			rows: [...lines.values()]
				.sort((a, b) => a.at - b.at)
				.map(({ header, cells }): Row => {
					const own: Cell[] = [...names].map((name) => cells.get(name) ?? []);
					const point = own[0][1];
					return {
						header,
						point: share && point,
						cells: [
							// A header cell must have a text, thus a row without a key starts with an empty cell.
							...(header === undefined ? [[] as Cell] : []),
							...own,
							...(share ? [[point && share(point as ChartPoint)] as Cell] : [])
						]
					};
				})
		};
	});

	const current = (point: Item | undefined) =>
		(point && ctx.isSelected(point as ChartPoint)) || undefined;

	// Without a caption, the title of the chart names the table.
	const labelledBy = $derived((!caption && ctx.titleId) || undefined);

	// The styles remove the table from the screen, but not from the accessibility tree. They are on
	// a box around the table, not on the table: a table is never narrower than its widest cell, so
	// a hidden table of 1px would be as wide as its text, and a box that scrolls around the chart
	// would scroll for no reason. The overflow of the box cuts that width.
	const HIDDEN =
		'position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0';
</script>

<div style={visibility === 'screen-reader' ? HIDDEN : undefined}>
	<table
		class={className}
		data-data-table=""
		data-visibility={visibility}
		aria-labelledby={labelledBy}
		{...restProps}
	>
		{#if caption}<caption>{caption}</caption>{/if}
		<thead>
			<tr>
				{#each table.head as header, i (i)}
					<th scope="col">{header}</th>
				{/each}
			</tr>
		</thead>
		<tbody>
			<!-- A row of one point holds the selection; in a row of values, each cell holds its own. -->
			{#each table.rows as row, r (r)}
				<tr aria-current={current(row.point)} data-selected={current(row.point)}>
					{#if row.header !== undefined}<th scope="row">{row.header}</th>{/if}
					{#each row.cells as cell, i (i)}
						{@const picked = current(row.point ? undefined : cell[1])}
						<td aria-current={picked} data-selected={picked}>{cell[0]}</td>
					{/each}
				</tr>
			{/each}
		</tbody>
		<!-- A rule is not a row of the data: its row is in the footer, and its value spans the columns. -->
		<tfoot>
			{#each ctx.rules as rule, i (i)}
				<tr data-rule="">
					<th scope="row">{rule.label}</th><td colspan={table.head.length - 1}>{rule.text}</td>
				</tr>
			{/each}
		</tfoot>
	</table>
</div>

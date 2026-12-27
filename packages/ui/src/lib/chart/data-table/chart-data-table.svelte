<script lang="ts">
	import { channelName } from '../internal/channel.js';
	import { useChartContext, type ChartPoint, type ChartTable } from '../root/context.js';
	import type { ChartDataTableProps } from '../types.js';

	let {
		visibility = 'screen-reader',
		caption,
		rowHeader,
		class: className = '',
		...restProps
	}: ChartDataTableProps = $props();

	const ctx = useChartContext('Chart.DataTable');

	type Row = ChartTable['rows'][number];
	/** An axis: the header of its column, the number of a point on it, and the text of a number. */
	type Axis = [name: string, read: (p: ChartPoint) => number, format: (value: number) => string];

	const table = $derived.by((): ChartTable => {
		const { marks } = ctx;
		// A mark that only adds notes to the points of the others does not make the table.
		const first = marks.find((mark) => !mark.note);
		// A mark whose points hold other values than an x and a y value makes its own table.
		if (first?.table) return first.table(rowHeader);

		const axes: Axis[] = [
			[ctx.xLabel ?? channelName(ctx.x, 'x'), (p) => ctx.toX(p.x), ctx.formatX],
			[ctx.yLabel ?? channelName(ctx.y, 'y'), (p) => ctx.toY(p.y), ctx.formatY]
		];
		// The rows follow the axis of the categories: x, or y for a mark with horizontal bars.
		if (first?.horizontal?.()) axes.reverse();
		const [[keyName, readKey, formatKey], [valueName, readValue, formatValue]] = axes;
		// The notes of the other marks, for example an interval, go after the value.
		const text = (p: ChartPoint) =>
			[formatValue(readValue(p)), ...marks.flatMap((mark) => mark.note?.(p) ?? [])]
				.flat()
				.join(' ');

		// A mark of single points, as the dot mark, makes one row per point, in the order of the
		// keyboard. No column identifies a row, thus the rows have no header cell.
		if (first?.list) {
			const points = ctx.entries.flatMap((entry) => entry.points);
			// Without series, the first column goes.
			const from = points.some((p) => p.series) ? 0 : 1;
			return {
				head: [rowHeader ?? channelName(ctx.series, 'series'), keyName, valueName].slice(from),
				rows: points.map((p) => ({
					point: p,
					cells: [p.series, formatKey(readKey(p)), text(p)].slice(from).map((t) => [t])
				}))
			};
		}

		// A row per key value and a column per series. Two marks with one series name make one column.
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a scratch map for one pass.
		const columns = new Map<string, Map<number, ChartPoint>>();
		for (const s of marks.flatMap((mark) => mark.read())) {
			if (!columns.has(s.name)) columns.set(s.name, new Map(s.points.map((p) => [readKey(p), p])));
		}
		const all = [...columns.values()];
		// A mark of parts of a whole has one series, and a column with the share of each part. Its
		// row holds the selection, as a row of one point does.
		const share = first?.share;
		return {
			head: [
				rowHeader ?? keyName,
				// One series without a name has the name of the value channel as its column header.
				...[...columns.keys()].map((name) => name || valueName),
				...(share ? ['%'] : [])
			],
			rows: [...new Set(all.flatMap((cells) => [...cells.keys()]))]
				.sort((a, b) => a - b)
				.map((k): Row => {
					const points = all.map((cells) => cells.get(k));
					const cells: Row['cells'] = points.map((p) => [p && text(p), p]);
					if (share) cells.push([points[0] && share(points[0])]);
					return { header: formatKey(k), cells, point: share && points[0] };
				})
		};
	});

	const current = (point: ChartPoint | undefined) =>
		point && ctx.isSelected(point) ? 'true' : undefined;

	// The styles remove the table from the screen, but not from the accessibility tree. They are on
	// a box around the table, not on the table: a table is never narrower than its widest cell, so
	// a hidden table of 1px would be as wide as its text, and a box that scrolls around the chart
	// would scroll for no reason. The overflow of the box cuts that width.
	const HIDDEN =
		'position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0';
</script>

<!-- Without a caption, the title of the chart names the table. -->
<div style={visibility === 'screen-reader' ? HIDDEN : undefined}>
	<table
		class={className}
		data-data-table=""
		data-visibility={visibility}
		aria-labelledby={caption ? undefined : ctx.titleId}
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
					{#each row.cells as [text, point], i (i)}
						{@const cell = row.point ? undefined : current(point)}
						<td aria-current={cell} data-selected={cell}>{text}</td>
					{/each}
				</tr>
			{/each}
		</tbody>
		<!-- A rule is not a row of the data: its row is in the footer, and its value spans the columns. -->
		<tfoot>
			{#each ctx.rules as rule, i (i)}
				<tr data-rule=""
					><th scope="row">{rule.label}</th><td colspan={table.head.length - 1}>{rule.text}</td></tr
				>
			{/each}
		</tfoot>
	</table>
</div>

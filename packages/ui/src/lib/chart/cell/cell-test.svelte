<script lang="ts">
	import * as Chart from '../index.parts.js';
	import { scaleBand } from '../scales/band.js';
	import type { ChartCellProps, ChartPoint, ChartRootProps } from '../types.js';

	type Row = { hour?: string | number; day?: string; visits?: number | null; id?: string };

	const DEFAULT: Row[] = [
		{ hour: '9', day: 'Mon', visits: 0 },
		{ hour: '10', day: 'Mon', visits: 25 },
		{ hour: '11', day: 'Mon', visits: 50 },
		{ hour: '9', day: 'Tue', visits: 75 },
		{ hour: '11', day: 'Tue', visits: 100 }
	];

	let {
		data = DEFAULT,
		width = 300,
		height = 100,
		padding = 0,
		title = 'Visits',
		id = 'c',
		cell = {},
		root = {},
		selected = $bindable(null),
		onSelect
	}: {
		data?: Row[];
		width?: number;
		height?: number;
		padding?: number;
		title?: string;
		id?: string;
		cell?: Partial<ChartCellProps<Row>>;
		root?: Partial<ChartRootProps<Row>>;
		selected?: ChartPoint<Row> | null;
		onSelect?: (point: ChartPoint<Row>) => void;
	} = $props();
</script>

<Chart.Root
	{id}
	{data}
	x="hour"
	y="day"
	xScale={{ type: scaleBand, padding }}
	yScale={{ type: scaleBand, padding }}
	locale="en-US"
	{width}
	{height}
	margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
	style="width: {width}px"
	bind:selected
	{onSelect}
	{...root}
>
	<Chart.Title>{title}</Chart.Title>
	<Chart.Plot>
		<Chart.Axis position="bottom" />
		<Chart.Cell {data} value="visits" valueLabel="Visits" {...cell} />
	</Chart.Plot>
	<Chart.ColorLegend />
	<Chart.Legend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

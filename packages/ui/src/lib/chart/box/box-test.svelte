<script lang="ts">
	import * as Chart from '../index.parts.js';
	import { scaleBand } from '../scales/band.js';
	import type { ChartBoxProps, ChartBoxSummary, ChartRootProps } from '../types.js';

	type Row = ChartBoxSummary & { team: string; kind?: string };

	const DEFAULT: Row[] = [
		{ team: 'A', low: 20, q1: 40, median: 50, q3: 70, high: 80, outliers: [0, 100] },
		{ team: 'B', low: 10, q1: 20, median: 20, q3: 30, high: 90 }
	];

	let {
		data = DEFAULT,
		horizontal = false,
		width = 200,
		height = 100,
		box = {},
		root = {}
	}: {
		data?: Row[];
		horizontal?: boolean;
		width?: number;
		height?: number;
		box?: Partial<ChartBoxProps<Row>>;
		root?: Partial<ChartRootProps<Row>>;
	} = $props();

	const band = { type: scaleBand, padding: 0 };
</script>

<Chart.Root
	id="b"
	xScale={horizontal ? {} : band}
	yScale={horizontal ? band : {}}
	locale="en-US"
	{width}
	{height}
	margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
	style="width: {width}px"
	aria-label="Minutes by team"
	{...root}
>
	<Chart.Plot>
		<Chart.Box {data} {...horizontal ? { y: 'team' } : { x: 'team' }} {...box} />
	</Chart.Plot>
	<Chart.Legend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

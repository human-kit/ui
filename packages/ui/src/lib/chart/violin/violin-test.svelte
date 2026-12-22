<script lang="ts">
	import * as Chart from '../index.parts.js';
	import { scaleBand } from '../scales/band.js';
	import type { ChartRootProps, ChartViolinProps } from '../types.js';

	type Row = { team?: string; minutes?: number | null };

	const DEFAULT: Row[] = [0, 40, 50, 60, 100]
		.map((minutes): Row => ({ team: 'A', minutes }))
		.concat([20, 30, 40].map((minutes) => ({ team: 'B', minutes })));

	let {
		data = DEFAULT,
		horizontal = false,
		width = 200,
		height = 100,
		violin = {},
		root = {}
	}: {
		data?: Row[];
		horizontal?: boolean;
		width?: number;
		height?: number;
		violin?: Partial<ChartViolinProps<Row>>;
		root?: Partial<ChartRootProps<Row>>;
	} = $props();

	const band = { type: scaleBand, padding: 0 };
</script>

<Chart.Root
	id="v"
	{data}
	x={horizontal ? 'minutes' : 'team'}
	y={horizontal ? 'team' : 'minutes'}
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
		<Chart.Violin {...violin as object} />
	</Chart.Plot>
	<Chart.Legend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

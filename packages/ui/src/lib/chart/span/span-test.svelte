<script lang="ts">
	import * as Chart from '../index.parts.js';
	import { scaleBand } from '../scales/band.js';
	import { scaleTime } from '../scales/time.js';
	import type { ChartRootProps, ChartSpanProps } from '../types.js';

	type Row = {
		task?: string;
		from?: number | Date | null;
		to?: number | Date | null;
		team?: string;
		id?: string;
	};

	const DEFAULT: Row[] = [
		{ task: 'A', from: 0, to: 40 },
		{ task: 'B', from: 40, to: 100 },
		{ task: 'C', from: 100, to: 25 },
		{ task: 'D', from: 25, to: 25 }
	];

	let {
		data = DEFAULT,
		horizontal = false,
		time = false,
		width = 400,
		height = 100,
		span = {},
		root = {}
	}: {
		data?: Row[];
		horizontal?: boolean;
		time?: boolean;
		width?: number;
		height?: number;
		span?: Partial<ChartSpanProps<Row>>;
		root?: Partial<ChartRootProps<Row>>;
	} = $props();

	const value = $derived(time ? { type: scaleTime, zero: false, nice: false } : {});
	const band = { type: scaleBand, padding: 0 };
</script>

<Chart.Root
	id="s"
	xScale={horizontal ? value : band}
	yScale={horizontal ? band : value}
	locale="en-US"
	{width}
	{height}
	margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
	style="width: {width}px"
	aria-label="Spans"
	{...root}
>
	<Chart.Plot>
		<Chart.Span
			{data}
			{...horizontal ? { y: 'task' } : { x: 'task' }}
			start="from"
			end="to"
			{...span}
		/>
	</Chart.Plot>
	<Chart.Legend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

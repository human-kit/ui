<script lang="ts">
	import * as Chart from '../index.parts.js';
	import { scaleBand } from '../scales/band.js';
	import type { ChartCandlestickProps, ChartRootProps } from '../types.js';

	type Row = {
		day: string | number | Date;
		open?: number | null;
		high?: number | null;
		low?: number | null;
		close?: number | null;
		fund?: string;
	};

	const DEFAULT: Row[] = [
		{ day: 'Mon', open: 20, high: 80, low: 0, close: 60 },
		{ day: 'Tue', open: 60, high: 100, low: 40, close: 50 },
		{ day: 'Wed', open: 50, high: 50, low: 50, close: 50 }
	];

	let {
		data = DEFAULT,
		width = 300,
		height = 100,
		candle = {},
		root = {}
	}: {
		data?: Row[];
		width?: number;
		height?: number;
		candle?: Partial<ChartCandlestickProps<Row>>;
		root?: Partial<ChartRootProps<Row>>;
	} = $props();
</script>

<Chart.Root
	id="k"
	xScale={typeof data[0]?.day === 'string' ? { type: scaleBand, padding: 0 } : {}}
	locale="en-US"
	{width}
	{height}
	margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
	style="width: {width}px"
	aria-label="Price"
	{...root}
>
	<Chart.Plot>
		<Chart.Candlestick {data} x="day" y="close" open="open" high="high" low="low" {...candle} />
	</Chart.Plot>
	<Chart.Legend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

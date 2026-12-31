<!-- One chart for the marks that show categories without a straight axis. -->
<script lang="ts">
	import * as Chart from '../index.parts.js';
	import { scaleBand } from '../scales/band.js';
	import type {
		ChartFunnelProps,
		ChartRadarProps,
		ChartRadialBarProps,
		ChartRootProps
	} from '../types.js';

	type Row = { name: string; v?: number | null; team?: string };

	const DEFAULT: Row[] = [
		{ name: 'A', v: 100 },
		{ name: 'B', v: 50 },
		{ name: 'C', v: 25 },
		{ name: 'D', v: 0 }
	];

	let {
		data = DEFAULT,
		mark = 'radar',
		series = false,
		width = 200,
		height = 200,
		root = {},
		options = {}
	}: {
		data?: Row[];
		mark?: 'radar' | 'radial-bar' | 'funnel';
		series?: boolean;
		width?: number;
		height?: number;
		root?: Partial<ChartRootProps<Row>>;
		options?: Partial<ChartRadarProps<Row> & ChartRadialBarProps<Row> & ChartFunnelProps<Row>>;
	} = $props();
</script>

<Chart.Root
	id="r"
	{data}
	x="name"
	y="v"
	series={series ? 'team' : undefined}
	xScale={{ type: scaleBand }}
	locale="en-US"
	{width}
	{height}
	margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
	style="width: {width}px"
	aria-label="Values"
	{...root}
>
	<Chart.Plot>
		{#if mark === 'radar'}<Chart.Radar {...options as object} />{/if}
		{#if mark === 'radial-bar'}<Chart.RadialBar {...options as object} />{/if}
		{#if mark === 'funnel'}<Chart.Funnel {...options as object} />{/if}
	</Chart.Plot>
	<Chart.Legend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

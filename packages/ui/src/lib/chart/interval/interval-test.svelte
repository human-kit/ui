<script lang="ts">
	import * as Chart from '../index.parts.js';
	import { scaleBand } from '../scales/band.js';
	import type { ChartBarProps, ChartIntervalProps, ChartRootProps } from '../types.js';

	type Row = {
		dose: string | number;
		mean: number;
		low?: number | null;
		high?: number | null;
		group?: string;
	};

	const DEFAULT: Row[] = [
		{ dose: 'A', mean: 50, low: 40, high: 70 },
		{ dose: 'B', mean: 80, low: 75, high: 100 }
	];

	let {
		data = DEFAULT,
		mark = 'bar',
		horizontal = false,
		before = false,
		interval = {},
		bar = {},
		root = {}
	}: {
		data?: Row[];
		mark?: 'bar' | 'line' | 'dot' | 'none';
		horizontal?: boolean;
		before?: boolean;
		interval?: Partial<ChartIntervalProps<Row>>;
		bar?: Partial<ChartBarProps<Row>>;
		root?: Partial<ChartRootProps<Row>>;
	} = $props();

	const category = $derived(typeof data[0]?.dose === 'string' ? { type: scaleBand } : {});
</script>

{#snippet intervals()}
	<Chart.Interval {data} low="low" high="high" label="95% CI" {...interval} />
{/snippet}

<Chart.Root
	id="i"
	{data}
	x={horizontal ? 'mean' : 'dose'}
	y={horizontal ? 'dose' : 'mean'}
	xScale={horizontal ? {} : { ...category }}
	yScale={horizontal ? { type: scaleBand } : {}}
	locale="en-US"
	width={200}
	height={100}
	margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
	style="width: 200px"
	aria-label="Response by dose"
	{...root}
>
	<Chart.Plot>
		{#if before}{@render intervals()}{/if}
		{#if mark === 'bar'}<Chart.Bar {...bar as object} />{/if}
		{#if mark === 'line'}<Chart.Line />{/if}
		{#if mark === 'dot'}<Chart.Dot />{/if}
		{#if !before}{@render intervals()}{/if}
	</Chart.Plot>
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

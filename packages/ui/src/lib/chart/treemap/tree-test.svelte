<script lang="ts">
	import * as Chart from '../index.parts.js';
	import type { ChartSunburstProps, ChartTreemapProps } from '../types.js';

	type Row = { id: string; up?: string | null; name?: string; sales?: number | null };

	const DEFAULT: Row[] = [
		{ id: 'eu', name: 'Europe' },
		{ id: 'fr', up: 'eu', name: 'France', sales: 30 },
		{ id: 'es', up: 'eu', name: 'Spain', sales: 20 },
		{ id: 'as', name: 'Asia' },
		{ id: 'jp', up: 'as', name: 'Japan', sales: 50 }
	];

	let {
		data = DEFAULT,
		shape = 'treemap',
		width = 400,
		height = 200,
		mark = {}
	}: {
		data?: Row[];
		shape?: 'treemap' | 'sunburst';
		width?: number;
		height?: number;
		mark?: Partial<ChartTreemapProps<Row> & ChartSunburstProps<Row>>;
	} = $props();

	const common = $derived({
		data,
		key: 'id',
		parent: 'up',
		value: 'sales',
		label: (row: Row) => row.name ?? row.id
	} as const);
</script>

<Chart.Root
	id="t"
	locale="en-US"
	{width}
	{height}
	margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
	style="width: {width}px; font: 12px Arial"
	aria-label="Sales"
>
	<Chart.Plot>
		{#if shape === 'treemap'}
			<Chart.Treemap {...common} {...mark} />
		{:else}
			<Chart.Sunburst {...common} {...mark} />
		{/if}
	</Chart.Plot>
	<Chart.Legend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

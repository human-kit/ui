<script lang="ts">
	import * as Chart from '../index.parts.js';
	import type { ChartSankeyProps } from '../types.js';

	type Row = { from?: string; to?: string; amount?: number | null; id?: string };

	const DEFAULT: Row[] = [
		{ from: 'Gas', to: 'Power', amount: 60 },
		{ from: 'Sun', to: 'Power', amount: 40 },
		{ from: 'Power', to: 'Homes', amount: 70 },
		{ from: 'Power', to: 'Trains', amount: 30 }
	];

	let {
		data = DEFAULT,
		width = 400,
		height = 200,
		sankey = {}
	}: {
		data?: Row[];
		width?: number;
		height?: number;
		sankey?: Partial<ChartSankeyProps<Row>>;
	} = $props();
</script>

<Chart.Root
	id="y"
	locale="en-US"
	{width}
	{height}
	margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
	style="width: {width}px"
	aria-label="Energy"
>
	<Chart.Plot>
		<Chart.Sankey {data} source="from" target="to" value="amount" {...sankey} />
	</Chart.Plot>
	<Chart.Legend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

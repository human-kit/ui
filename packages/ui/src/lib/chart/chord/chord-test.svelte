<script lang="ts">
	import * as Chart from '../index.parts.js';
	import type { ChartChordProps } from '../types.js';

	type Row = { from?: string; to?: string; people?: number | null; id?: string };

	const DEFAULT: Row[] = [
		{ from: 'North', to: 'South', people: 3 },
		{ from: 'South', to: 'West', people: 2 },
		{ from: 'West', to: 'North', people: 1 }
	];

	let {
		data = DEFAULT,
		width = 400,
		height = 200,
		chord = {}
	}: {
		data?: Row[];
		width?: number;
		height?: number;
		chord?: Partial<ChartChordProps<Row>>;
	} = $props();
</script>

<Chart.Root
	id="y"
	locale="en-US"
	{width}
	{height}
	margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
	style="width: {width}px"
	aria-label="Moves"
>
	<Chart.Plot>
		<Chart.Chord {data} source="from" target="to" value="people" {...chord} />
	</Chart.Plot>
	<Chart.Legend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

<script lang="ts">
	import { Chart } from '../index.js';
	import { scaleBand } from '../scales/band.js';

	// A chart with straight axes, or a pie, each with one more part than its marks.
	let {
		round = false,
		width,
		plot = {}
	}: { round?: boolean; width?: number; plot?: Record<string, unknown> } = $props();

	const data = [
		{ x: 'a', y: 1 },
		{ x: 'b', y: 3 }
	];
</script>

<Chart.Root
	{data}
	x="x"
	y="y"
	xScale={round ? undefined : { type: scaleBand }}
	{width}
	height={300}
	aria-label="Sales"
	style="margin: 0"
>
	<Chart.Plot {...plot}>
		{#if round}
			<Chart.Arc />
			<Chart.Rule value={2} label="Target" />
		{:else}
			<Chart.Grid />
			<Chart.Axis position="bottom" />
			<Chart.Axis position="left" />
			<Chart.Bar />
			<Chart.Dot />
		{/if}
	</Chart.Plot>
	<Chart.Legend />
	<Chart.DataTable />
</Chart.Root>

<!-- A dot or a second bar on each bar, as a target on a value. -->
<script lang="ts">
	import * as Chart from '../index.parts.js';
	import { scaleBand } from '../scales/band.js';
	import type { ChartPoint } from '../types.js';

	type Row = { k: string; value: number; target: number };
	let {
		style,
		second = 'dot',
		tooltip = true
	}: { style?: string; second?: 'dot' | 'bar'; tooltip?: boolean } = $props();
	let lifts = $state(0);
	let selected: ChartPoint<Row> | null = $state(null);

	const data: Row[] = [
		{ k: 'a', value: 100, target: 50 },
		{ k: 'b', value: 100, target: 40 }
	];
</script>

<Chart.Root
	{data}
	x="k"
	y="value"
	xScale={{ type: scaleBand, padding: 0 }}
	yScale={{ domain: [0, 100] }}
	width={200}
	height={100}
	margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
	bind:selected
	aria-label="Values and targets"
>
	<Chart.Plot {style} onpointerup={() => lifts++}>
		<Chart.Bar name="Value" />
		{#if second === 'dot'}<Chart.Dot {data} x="k" y="target" name="Target" />
		{:else}<Chart.Bar {data} x="k" y="target" name="Target" />{/if}
	</Chart.Plot>
	{#if tooltip}<Chart.Tooltip />{/if}
</Chart.Root>
<output data-testid="selected">{selected?.series}</output>
<output data-testid="lifts">{lifts}</output>

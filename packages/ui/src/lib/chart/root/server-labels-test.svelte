<script lang="ts">
	import * as Chart from '../index.parts.js';
	import { scaleBand } from '../scales/band.js';
	import type { ChartMargin } from './context.js';

	let {
		names,
		grid = true,
		axes = true,
		tickSize,
		xLabel,
		yLabel,
		margin
	}: {
		names: string[];
		grid?: boolean;
		axes?: boolean;
		tickSize?: number;
		xLabel?: string;
		yLabel?: string;
		margin?: Partial<ChartMargin>;
	} = $props();
	const data = $derived(names.map((name, i) => ({ name, share: i + 1 })));
</script>

<Chart.Root
	{data}
	x="share"
	y="name"
	yScale={{ type: scaleBand }}
	{xLabel}
	{yLabel}
	{margin}
	aria-label="Languages"
>
	<Chart.Plot>
		{#if grid}<Chart.Grid />{/if}
		{#if axes}
			<Chart.Axis position="bottom" {tickSize} />
			<Chart.Axis position="left" {tickSize} />
		{/if}
		<Chart.Bar />
	</Chart.Plot>
</Chart.Root>

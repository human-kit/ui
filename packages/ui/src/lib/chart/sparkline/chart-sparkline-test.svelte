<!-- A chart and a sparkline of the same data, for the tests. -->
<script lang="ts">
	import { Chart } from '../index.js';
	import { scaleBand } from '../scales/band.js';
	import { Sparkline } from './index.js';

	type Row = { month: string; total: number | null };
	let { rows, kind = 'line' }: { rows: Row[]; kind?: 'line' | 'area' | 'column' } = $props();

	const yScale = { zero: false, nice: false };
	const zeroed = { zero: true, nice: false };
	const margin = { top: 0, right: 0, bottom: 0, left: 0 };
</script>

<div class="theme" style="width:200px">
	{#if kind === 'column'}
		<Chart.Root
			data={rows}
			x="month"
			y="total"
			xScale={{ type: scaleBand }}
			yScale={zeroed}
			width={200}
			height={40}
			{margin}
			aria-label="Sales"
		>
			<Chart.Plot><Chart.Bar /></Chart.Plot>
		</Chart.Root>
		<Sparkline values={rows} y="total" x="month" type="column" height={40} />
	{:else}
		<Chart.Root
			data={rows}
			x={(_, i) => i}
			y="total"
			{yScale}
			width={200}
			height={40}
			{margin}
			aria-label="Sales"
		>
			<Chart.Plot>
				{#if kind === 'area'}<Chart.Area />{:else}<Chart.Line r={0} />{/if}
			</Chart.Plot>
		</Chart.Root>
		<Sparkline values={rows} y="total" x="month" type={kind} {yScale} height={40} />
	{/if}
</div>

<!-- A plot with handlers of the consumer. -->
<script lang="ts">
	import * as Chart from '../index.parts.js';
	import type { ChartPlotProps, ChartPoint } from '../types.js';

	type Row = { k: number; v: number };
	let { handlers }: { handlers: Pick<ChartPlotProps, 'onclick' | 'onkeydown'> } = $props();
	let selected: ChartPoint<Row> | null = $state(null);

	const data: Row[] = [
		{ k: 1, v: 1 },
		{ k: 2, v: 2 }
	];
</script>

<Chart.Root {data} x="k" y="v" width={200} height={100} bind:selected aria-label="Values">
	<Chart.Plot {...handlers}><Chart.Dot /></Chart.Plot>
</Chart.Root>
<output data-testid="selected">{selected?.x}</output>

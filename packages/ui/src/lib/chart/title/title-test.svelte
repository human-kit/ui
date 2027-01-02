<script lang="ts">
	import * as Chart from '../index.parts.js';

	let { id, shown = true }: { id?: string; shown?: boolean } = $props();
</script>

<Chart.Root data={[{ x: 1, y: 2 }]} x="x" y="y" width={300} height={160} locale="en-US" id="sales">
	{#if shown}<Chart.Title {id}>Sales</Chart.Title>{/if}
	<Chart.Plot><Chart.Line /></Chart.Plot>
	<Chart.DataTable />
</Chart.Root>

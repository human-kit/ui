<script lang="ts">
	import { Chart } from '../../packages/ui/src/lib/chart/index.js';
	import { scaleBand } from '../../packages/ui/src/lib/chart/scales/band.js';

	let { data }: { data: { x: string; y: number }[] } = $props();
</script>

<Chart.Root data={[]} x="x" y="y" xScale={{ type: scaleBand }} aria-label="Mosaic">
	<Chart.Plot>
		<Chart.Mosaic {data} x="x" y="y" />
	</Chart.Plot>
</Chart.Root>

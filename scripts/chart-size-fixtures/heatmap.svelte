<script lang="ts">
	import { Chart } from '../../packages/ui/src/lib/chart/index.js';
	import { scaleBand } from '../../packages/ui/src/lib/chart/scales/band.js';

	let { data }: { data: { x: string; y: string; v: number }[] } = $props();
</script>

<Chart.Root
	{data}
	x="x"
	y="y"
	xScale={{ type: scaleBand }}
	yScale={{ type: scaleBand }}
	aria-label="Heatmap"
>
	<Chart.Plot>
		<Chart.Cell {data} value="v" />
	</Chart.Plot>
	<Chart.ColorLegend />
</Chart.Root>

<script>
	import { Chart } from '@human-kit/ui/chart';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';
	import { points } from './data.js';

	let { tick = 0 } = $props();
	const data = $derived(points(36, tick).map((p) => ({ ...p, y: `row ${Math.floor(p.n / 6)}` })));
</script>

<div style="width: 480px; height: 240px">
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
</div>

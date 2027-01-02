<script>
	import { Chart } from '@human-kit/ui/chart';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';
	import { points } from './data.js';

	let { tick = 0 } = $props();
	const data = $derived(points(6, tick).sort((p, q) => q.y - p.y));
</script>

<div style="width: 480px; height: 240px">
	<Chart.Root {data} x="x" y="y" xScale={{ type: scaleBand }} aria-label="Funnel">
		<Chart.Plot>
			<Chart.Funnel />
		</Chart.Plot>
	</Chart.Root>
</div>

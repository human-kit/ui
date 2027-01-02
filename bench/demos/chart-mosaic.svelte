<script>
	import { Chart } from '@human-kit/ui/chart';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';
	import { points } from './data.js';

	let { tick = 0 } = $props();
	const data = $derived(points(24, tick).map((p) => ({ ...p, y: p.s })));
</script>

<div style="width: 480px; height: 240px">
	<Chart.Root data={[]} x="x" y="y" xScale={{ type: scaleBand }} aria-label="Mosaic">
		<Chart.Plot>
			<Chart.Mosaic {data} x="x" y="y" />
		</Chart.Plot>
	</Chart.Root>
</div>

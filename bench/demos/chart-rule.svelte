<script>
	import { Chart } from '@human-kit/ui/chart';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';
	import { points } from './data.js';

	let { tick = 0 } = $props();
	const data = $derived(points(6, tick));
</script>

<div style="width: 480px; height: 240px">
	<Chart.Root {data} x="x" y="y" xScale={{ type: scaleBand }} aria-label="Bars with a target">
		<Chart.Plot>
			<Chart.Rule value={100} label="Target" />
			<Chart.Bar />
		</Chart.Plot>
		<Chart.DataTable />
	</Chart.Root>
</div>

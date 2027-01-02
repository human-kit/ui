<script>
	import { Chart } from '@human-kit/ui/chart';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';
	import { points } from './data.js';

	let { tick = 0 } = $props();
	const data = $derived(points(12, tick));
</script>

<div style="width: 480px; height: 240px">
	<Chart.Root {data} x="x" y="y" series="s" xScale={{ type: scaleBand }} aria-label="Bars">
		<Chart.Plot>
			<Chart.Grid />
			<Chart.Axis position="bottom" />
			<Chart.Axis position="left" />
			<Chart.Bar layout="stacked" />
		</Chart.Plot>
	</Chart.Root>
</div>

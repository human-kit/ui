<script>
	import { Chart } from '@human-kit/ui/chart';
	import { points } from './data.js';

	let { tick = 0 } = $props();
	const data = $derived(points(60, tick).map((p) => ({ ...p, x: p.n })));
</script>

<div style="width: 480px; height: 240px">
	<Chart.Root {data} x="x" y="y" series="s" xLabel="X" yLabel="Y" aria-label="Scatter">
		<Chart.Plot>
			<Chart.Grid />
			<Chart.Axis position="bottom" />
			<Chart.Axis position="left" />
			<Chart.Dot />
		</Chart.Plot>
		<Chart.Legend />
	</Chart.Root>
</div>

<script>
	import { Chart } from '@human-kit/ui/chart';
	import { points } from './data.js';

	let { tick = 0 } = $props();
	const data = $derived(points(60, tick).map((p) => ({ ...p, x: p.n })));
</script>

<div style="width: 480px; height: 240px">
	<Chart.Root data={[]} x="x" y="y" aria-label="Contour">
		<Chart.Plot>
			<Chart.Contour {data} x="x" y="y" />
		</Chart.Plot>
	</Chart.Root>
</div>

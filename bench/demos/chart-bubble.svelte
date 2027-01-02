<script>
	import { Chart } from '@human-kit/ui/chart';
	import { points } from './data.js';

	let { tick = 0 } = $props();
	const data = $derived(points(30, tick).map((p) => ({ ...p, x: p.n })));
</script>

<div style="width: 480px; height: 240px">
	<Chart.Root aria-label="Bubble">
		<Chart.Plot>
			<Chart.Bubble {data} x="x" y="y" size="v" />
		</Chart.Plot>
	</Chart.Root>
</div>

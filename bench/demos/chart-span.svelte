<script>
	import { Chart } from '@human-kit/ui/chart';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';
	import { points } from './data.js';

	let { tick = 0 } = $props();
	const data = $derived(points(6, tick));
</script>

<div style="width: 480px; height: 240px">
	<Chart.Root xScale={{ type: scaleBand }} aria-label="Span">
		<Chart.Plot>
			<Chart.Span {data} x="x" start="a" end="b" />
		</Chart.Plot>
	</Chart.Root>
</div>

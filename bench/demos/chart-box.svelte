<script>
	import { Chart } from '@human-kit/ui/chart';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';
	import { boxes } from '@human-kit/ui/chart/transforms/quartiles';
	import { points } from './data.js';

	let { tick = 0 } = $props();
	const data = $derived(points(60, tick));
</script>

<div style="width: 480px; height: 240px">
	<Chart.Root xScale={{ type: scaleBand }} aria-label="Boxes">
		<Chart.Plot>
			<Chart.Box data={boxes(data, { by: 'x', value: 'y' })} x="group" />
		</Chart.Plot>
	</Chart.Root>
</div>

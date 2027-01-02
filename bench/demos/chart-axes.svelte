<script>
	import { Chart } from '@human-kit/ui/chart';
	import { scaleTime } from '@human-kit/ui/chart/scales/time';
	import { months } from './data.js';

	let { tick = 0 } = $props();
	const data = $derived(months(tick).slice(0, 12));
</script>

<div style="width: 480px; height: 240px">
	<Chart.Root {data} x="x" y="y" xScale={{ type: scaleTime }} aria-label="Line">
		<Chart.Plot>
			<Chart.Grid />
			<Chart.Axis position="bottom" />
			<Chart.Axis position="left" label="Value" />
			<Chart.Line />
		</Chart.Plot>
	</Chart.Root>
</div>

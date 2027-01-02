<script>
	import { Chart } from '@human-kit/ui/chart';
	import { scaleTime } from '@human-kit/ui/chart/scales/time';
	import { months } from './data.js';

	let { tick = 0 } = $props();
	const data = $derived(months(tick));
</script>

<div style="width: 480px; height: 240px">
	<Chart.Root {data} x="x" y="y" series="s" xScale={{ type: scaleTime }}>
		<Chart.Title>Full</Chart.Title>
		<Chart.Plot>
			<Chart.Grid />
			<Chart.Axis position="bottom" />
			<Chart.Axis position="left" label="Value" />
			<Chart.Area stacked />
		</Chart.Plot>
		<Chart.Legend />
		<Chart.Tooltip />
		<Chart.DataTable />
	</Chart.Root>
</div>

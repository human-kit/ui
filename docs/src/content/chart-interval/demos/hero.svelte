<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';

	const data = [
		{ dose: '0 mg', response: 12, low: 8, high: 16 },
		{ dose: '5 mg', response: 24, low: 18, high: 30 },
		{ dose: '10 mg', response: 41, low: 34, high: 48 },
		{ dose: '20 mg', response: 47, low: 36, high: 58 }
	];
</script>

<Chart.Root
	{data}
	x="dose"
	y="response"
	xScale={{ type: scaleBand, padding: 0.4 }}
	class="demo-chart"
>
	<Chart.Title>Response by dose, with the 95% confidence interval</Chart.Title>
	<Chart.Plot>
		<Chart.Grid />
		<Chart.Axis position="bottom" />
		<Chart.Axis position="left" label="Response (%)" />
		<Chart.Bar />
		<Chart.Interval {data} low="low" high="high" label="95% CI" />
	</Chart.Plot>
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';

	const data = [
		{ team: 'North', result: 82, target: 75 },
		{ team: 'South', result: 64, target: 70 },
		{ team: 'East', result: 91, target: 85 },
		{ team: 'West', result: 58, target: 80 }
	];
</script>

<Chart.Root
	{data}
	x="result"
	y="team"
	yScale={{ type: scaleBand, padding: 0.5 }}
	xScale={{ domain: [0, 100] }}
	height={220}
	class="demo-chart"
>
	<Chart.Title>Result of each team and its target, in percent</Chart.Title>
	<Chart.Plot>
		<Chart.Grid axis="x" />
		<Chart.Axis position="bottom" />
		<Chart.Axis position="left" />
		<Chart.Bar name="Result" />
		<Chart.Dot {data} x="target" name="Target" symbol="diamond" r={6} class="demo-second" />
	</Chart.Plot>
	<Chart.Legend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

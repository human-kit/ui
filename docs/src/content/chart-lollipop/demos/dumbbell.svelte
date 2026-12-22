<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';

	const wages = { Design: [31, 42], Sales: [28, 34], Support: [22, 23], Legal: [45, 41] };
	const data = Object.entries(wages).flatMap(([team, [before, after]]) => [
		{ team, year: '2020', wage: before },
		{ team, year: '2025', wage: after }
	]);
</script>

<Chart.Root
	{data}
	x="wage"
	y="team"
	series="year"
	xScale={{ zero: false }}
	yScale={{ type: scaleBand }}
	height={220}
	class="demo-chart"
>
	<Chart.Title>Wage per hour in two years</Chart.Title>
	<Chart.Plot>
		<Chart.Grid axis="x" />
		<Chart.Axis position="bottom" label="USD per hour" />
		<Chart.Axis position="left" />
		<Chart.Lollipop stem="range" />
	</Chart.Plot>
	<Chart.Legend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';

	const hours = {
		'Under 30': [5, 5.5, 6, 6, 6.5, 7, 7, 7.5, 8, 8, 8.5, 9, 9, 9.5, 10],
		'30 to 60': [5, 5.5, 6, 6, 6.5, 6.5, 6.5, 7, 7, 7, 7, 7.5, 7.5, 8, 9],
		'Over 60': [4, 4.5, 5, 5, 5, 5.5, 6, 6.5, 7.5, 8, 8, 8.5, 8.5, 9, 9]
	};
	const data = Object.entries(hours).flatMap(([age, values]) =>
		values.map((sleep) => ({ age, sleep }))
	);
</script>

<Chart.Root {data} x="age" y="sleep" xScale={{ type: scaleBand }} class="demo-chart">
	<Chart.Title>Hours of sleep by age</Chart.Title>
	<Chart.Plot>
		<Chart.Grid />
		<Chart.Axis position="bottom" />
		<Chart.Axis position="left" label="Hours" />
		<Chart.Violin />
	</Chart.Plot>
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

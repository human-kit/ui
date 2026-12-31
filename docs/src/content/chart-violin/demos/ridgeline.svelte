<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';

	const highs = {
		January: [-4, -2, -1, 0, 1, 1, 2, 3, 3, 4, 5, 7],
		March: [1, 3, 4, 6, 7, 7, 8, 9, 10, 11, 13, 15],
		May: [8, 11, 13, 14, 15, 16, 16, 17, 18, 19, 21, 24],
		July: [15, 17, 19, 20, 21, 22, 22, 23, 24, 26, 28, 31],
		September: [9, 12, 13, 15, 16, 16, 17, 18, 19, 20, 22, 25],
		November: [0, 2, 3, 5, 5, 6, 7, 8, 8, 9, 11, 13]
	};
	const data = Object.entries(highs).flatMap(([month, values]) =>
		values.map((degrees) => ({ month, degrees }))
	);
</script>

<Chart.Root
	{data}
	x="degrees"
	y="month"
	xFormat={(value) => `${value} °C`}
	yScale={{ type: scaleBand, padding: 0 }}
	height={320}
	margin={{ top: 40 }}
	class="demo-chart"
>
	<Chart.Title>Highest temperature of a day, by month</Chart.Title>
	<Chart.Plot>
		<Chart.Grid axis="x" />
		<Chart.Axis position="bottom" />
		<Chart.Axis position="left" />
		<Chart.Violin side="start" size={1.7} />
	</Chart.Plot>
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

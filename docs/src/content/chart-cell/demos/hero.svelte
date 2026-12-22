<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';

	const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
	const visits = [
		[12, 31, 48, 40, 27, 18],
		[15, 38, 52, 46, 30, 21],
		[14, 42, 61, 55, 33, 19],
		[11, 35, 50, 44, 29, 24],
		[9, 26, 39, 30, 16, 8]
	];
	const data = visits.flatMap((row, d) =>
		row.map((count, h) => ({ day: days[d], hour: `${8 + h * 2}:00`, count }))
	);
</script>

<Chart.Root
	{data}
	x="hour"
	y="day"
	xScale={{ type: scaleBand, padding: 0.04 }}
	yScale={{ type: scaleBand, padding: 0.08 }}
	yLabel="Day"
	height={240}
	class="demo-chart"
>
	<Chart.Title>Visits by day and hour</Chart.Title>
	<Chart.Plot>
		<Chart.Axis position="top" />
		<Chart.Axis position="left" label="" />
		<Chart.Cell {data} value="count" valueLabel="Visits" radius={3} labels />
	</Chart.Plot>
	<Chart.ColorLegend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

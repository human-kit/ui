<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleTime } from '@human-kit/ui/chart/scales/time';

	const plays = {
		Rock: [38, 41, 44, 40, 35, 31, 28, 26, 27, 29, 31, 30],
		Pop: [22, 25, 31, 38, 46, 52, 55, 51, 46, 42, 40, 43],
		Jazz: [14, 13, 12, 14, 17, 19, 18, 16, 15, 17, 21, 24],
		Folk: [9, 11, 15, 21, 26, 24, 19, 14, 11, 10, 9, 8]
	};
	const data = Object.entries(plays).flatMap(([genre, hours]) =>
		hours.map((value, i) => ({ genre, month: new Date(2025, i, 1), hours: value }))
	);
</script>

<Chart.Root
	data={[]}
	xScale={{ type: scaleTime }}
	xFormat={{ month: 'short' }}
	xLabel="Month"
	class="demo-chart"
>
	<Chart.Title>Hours of music per month, by genre</Chart.Title>
	<Chart.Plot>
		<Chart.Stream {data} x="month" y="hours" series="genre" />
		<Chart.Axis position="bottom" />
	</Chart.Plot>
	<Chart.Legend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

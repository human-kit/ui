<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';

	const months = [
		'Jan',
		'Feb',
		'Mar',
		'Apr',
		'May',
		'Jun',
		'Jul',
		'Aug',
		'Sep',
		'Oct',
		'Nov',
		'Dec'
	];
	const visits = {
		Flu: [62, 58, 41, 22, 12, 6, 5, 6, 11, 21, 35, 54],
		Allergy: [4, 6, 14, 31, 38, 30, 17, 12, 10, 7, 4, 3]
	};
	const data = Object.entries(visits).flatMap(([cause, counts]) =>
		counts.map((count, i) => ({ cause, month: months[i], count }))
	);
</script>

<Chart.Root
	{data}
	x="month"
	y="count"
	series="cause"
	xScale={{ type: scaleBand }}
	height={340}
	class="demo-chart"
>
	<Chart.Title>Visits to a clinic, by month and cause</Chart.Title>
	<Chart.Plot>
		<Chart.PolarArea />
	</Chart.Plot>
	<Chart.Legend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

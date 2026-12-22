<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleTime } from '@human-kit/ui/chart/scales/time';

	const mean = [3, 4, 7, 11, 15, 19, 21, 21, 17, 12, 7, 4];
	const data = mean.map((value, month) => ({
		month: new Date(2025, month, 1),
		value,
		low: value - 4 - (month % 3),
		high: value + 5 + (month % 4)
	}));
</script>

<Chart.Root
	{data}
	x="month"
	y="value"
	xScale={{ type: scaleTime }}
	xFormat={{ month: 'short' }}
	class="demo-chart"
>
	<Chart.Title>Mean temperature by month, with the lowest and the highest day</Chart.Title>
	<Chart.Plot>
		<Chart.Grid />
		<Chart.Interval {data} low="low" high="high" label="Range" shape="area" />
		<Chart.Axis position="bottom" />
		<Chart.Axis position="left" label="Temperature (°C)" />
		<Chart.Line />
	</Chart.Plot>
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

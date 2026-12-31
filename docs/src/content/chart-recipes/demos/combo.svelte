<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';

	const data = [
		{ month: 'Jan', sales: 42, goal: 40 },
		{ month: 'Feb', sales: 38, goal: 44 },
		{ month: 'Mar', sales: 51, goal: 48 },
		{ month: 'Apr', sales: 57, goal: 52 },
		{ month: 'May', sales: 49, goal: 56 },
		{ month: 'Jun', sales: 66, goal: 60 }
	];
</script>

<Chart.Root {data} x="month" y="sales" xScale={{ type: scaleBand }} class="demo-chart">
	<Chart.Title>Sales and goal by month, in thousands</Chart.Title>
	<Chart.Plot>
		<Chart.Grid />
		<Chart.Axis position="bottom" />
		<Chart.Axis position="left" />
		<Chart.Bar name="Sales" />
		<Chart.Line {data} y="goal" name="Goal" class="demo-second" />
	</Chart.Plot>
	<Chart.Legend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

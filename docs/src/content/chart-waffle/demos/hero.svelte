<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';

	const data = [
		{ transport: 'Train', people: 412 },
		{ transport: 'Bicycle', people: 296 },
		{ transport: 'Car', people: 208 },
		{ transport: 'On foot', people: 84 }
	];
</script>

<Chart.Root
	{data}
	x="transport"
	y="people"
	xScale={{ type: scaleBand }}
	height={240}
	class="demo-chart"
>
	<Chart.Title>How 1,000 people go to work</Chart.Title>
	<Chart.Plot>
		<Chart.Waffle columns={20} rows={10} radius={2} />
	</Chart.Plot>
	<Chart.Legend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

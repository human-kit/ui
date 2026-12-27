<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';

	const data = [
		{ stage: 'Visits', people: 8400 },
		{ stage: 'Sign-ups', people: 3900 },
		{ stage: 'Trials', people: 2100 },
		{ stage: 'Orders', people: 860 }
	];
</script>

<Chart.Root
	{data}
	x="stage"
	y="people"
	yLabel="People"
	xScale={{ type: scaleBand }}
	height={260}
	class="demo-chart"
>
	<Chart.Title>From a visit to an order</Chart.Title>
	<Chart.Plot>
		<Chart.Funnel />
	</Chart.Plot>
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

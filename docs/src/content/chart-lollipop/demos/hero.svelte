<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';

	const data = [
		{ sport: 'Football', minutes: 214 },
		{ sport: 'Running', minutes: 186 },
		{ sport: 'Tennis', minutes: 152 },
		{ sport: 'Yoga', minutes: 97 },
		{ sport: 'Golf', minutes: 61 }
	];
</script>

<Chart.Root
	{data}
	x="minutes"
	y="sport"
	yScale={{ type: scaleBand }}
	height={240}
	class="demo-chart"
>
	<Chart.Title>Minutes of sport per month</Chart.Title>
	<Chart.Plot>
		<Chart.Grid axis="x" />
		<Chart.Axis position="bottom" label="Minutes" />
		<Chart.Axis position="left" />
		<Chart.Lollipop />
	</Chart.Plot>
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

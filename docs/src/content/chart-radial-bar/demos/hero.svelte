<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';

	const data = [
		{ goal: 'Steps', done: 86 },
		{ goal: 'Exercise', done: 64 },
		{ goal: 'Sleep', done: 92 },
		{ goal: 'Water', done: 45 }
	];
</script>

<Chart.Root
	{data}
	x="goal"
	y="done"
	yLabel="Done (%)"
	xScale={{ type: scaleBand }}
	yScale={{ domain: [0, 100] }}
	height={280}
	class="demo-chart"
>
	<Chart.Title>Goals of the week, in percent</Chart.Title>
	<Chart.Plot>
		<Chart.RadialBar inner={0.35} />
	</Chart.Plot>
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

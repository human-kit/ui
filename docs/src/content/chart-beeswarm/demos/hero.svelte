<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';

	// The minutes of 180 trips. The same numbers come at each visit.
	const usual = { Bicycle: [24, 5], Bus: [36, 9], Car: [30, 13] };
	const data = Object.entries(usual).flatMap(([transport, [middle, spread]], t) =>
		Array.from({ length: 60 }, (_, i) => {
			const place = Math.sin((i + 1) * 12.9898 + t * 78.233) * 43758.5453;
			const part = place - Math.floor(place);
			const minutes = Math.round(
				(middle + spread * Math.log((part + 0.02) / (1.02 - part)) * 0.6) * 10
			);
			return { transport, minutes: Math.max(minutes, 50) / 10, time: i % 3 ? 'Day' : 'Night' };
		})
	);
</script>

<Chart.Root
	{data}
	x="minutes"
	y="transport"
	series="time"
	yScale={{ type: scaleBand }}
	xLabel="Minutes"
	height={300}
	class="demo-chart"
>
	<Chart.Title>The time of 180 trips to work</Chart.Title>
	<Chart.Plot>
		<Chart.Grid axis="x" />
		<Chart.Axis position="bottom" label="Minutes" />
		<Chart.Axis position="left" />
		<Chart.Beeswarm r={3.5} />
	</Chart.Plot>
	<Chart.Legend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

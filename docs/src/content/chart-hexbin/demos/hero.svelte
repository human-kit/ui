<script lang="ts">
	import { Chart } from '@human-kit/ui';

	// 2,000 trips: a longer trip takes more time. The numbers are the same on each load.
	let seed = 7;
	const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
	const normal = () => random() + random() + random() + random() - 2;
	const data = Array.from({ length: 2000 }, () => {
		const distance = Math.max(2 + random(), 13 + normal() * 8);
		return { distance, minutes: Math.max(8 + random() * 4, 6 + distance * 2.4 + normal() * 12) };
	});
</script>

<Chart.Root data={[]} xLabel="Distance (km)" yLabel="Time (min)" class="demo-chart">
	<Chart.Title>Time and distance of 2,000 trips</Chart.Title>
	<Chart.Plot>
		<Chart.Axis position="bottom" />
		<Chart.Axis position="left" />
		<Chart.Hexbin {data} x="distance" y="minutes" r={11} valueLabel="Trips" />
	</Chart.Plot>
	<Chart.ColorLegend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

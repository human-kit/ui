<script lang="ts">
	import { Chart } from '@human-kit/ui';

	// The eruptions of a geyser: short ones and long ones. The numbers are the same on each load.
	let seed = 11;
	const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
	const normal = () => random() + random() + random() + random() - 2;
	const data = Array.from({ length: 400 }, (_, i) => {
		const long = i % 3 > 0;
		return {
			minutes: (long ? 4.3 : 2) + normal() * (long ? 0.7 : 0.45),
			wait: (long ? 80 : 54) + normal() * 10
		};
	});
</script>

<Chart.Root
	data={[]}
	xLabel="Eruption (min)"
	yLabel="Wait (min)"
	xScale={{ domain: [0, 6] }}
	yScale={{ domain: [20, 110] }}
	class="demo-chart"
>
	<Chart.Title>Time of 400 eruptions, and the wait before each one</Chart.Title>
	<Chart.Plot>
		<Chart.Grid />
		<Chart.Axis position="bottom" />
		<Chart.Axis position="left" />
		<Chart.Contour {data} x="minutes" y="wait" />
	</Chart.Plot>
	<Chart.ColorLegend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';
	import { boxes } from '@human-kit/ui/chart/transforms/quartiles';

	const minutes = {
		Chat: [2, 4, 5, 6, 7, 7, 8, 9, 10, 11, 12, 14, 27],
		Email: [18, 26, 31, 35, 38, 40, 42, 45, 48, 52, 58, 66],
		Phone: [4, 6, 9, 11, 12, 14, 15, 17, 19, 22, 25, 44, 51],
		Forum: [22, 30, 34, 41, 47, 51, 55, 60, 64, 71, 78, 86]
	};
	const rows = Object.entries(minutes).flatMap(([channel, values]) =>
		values.map((value) => ({ channel, value }))
	);
	const data = boxes(rows, { by: 'channel', value: 'value' });
</script>

<Chart.Root xScale={{ type: scaleBand }} class="demo-chart">
	<Chart.Title>Time to the first answer, in minutes</Chart.Title>
	<Chart.Plot>
		<Chart.Grid />
		<Chart.Axis position="bottom" />
		<Chart.Axis position="left" label="Minutes" />
		<Chart.Box {data} x="group" />
	</Chart.Plot>
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

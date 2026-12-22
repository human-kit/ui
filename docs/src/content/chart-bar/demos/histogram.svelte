<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';
	import { bin } from '@human-kit/ui/chart/transforms/bin';

	const minutes = [
		3, 7, 8, 11, 12, 12, 14, 16, 17, 17, 18, 19, 21, 21, 22, 23, 23, 24, 24, 26, 27, 27, 28, 29, 31,
		32, 32, 33, 36, 37, 39, 41, 43, 46, 48, 52, 57, 68
	].map((value) => ({ value }));
	const data = bin(minutes, { value: 'value', bins: [0, 15, 30, 45, 60, 75], locale: 'en-US' });
</script>

<Chart.Root
	{data}
	x="label"
	y="count"
	yLabel="Orders"
	xScale={{ type: scaleBand, padding: 0.04 }}
	class="demo-chart"
>
	<Chart.Title>Time to deliver an order, in minutes</Chart.Title>
	<Chart.Plot>
		<Chart.Grid />
		<Chart.Axis position="bottom" label="Minutes" />
		<Chart.Axis position="left" label="Orders" />
		<Chart.Bar />
	</Chart.Plot>
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

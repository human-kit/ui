<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { density } from '@human-kit/ui/chart/transforms/density';

	const seconds = {
		'Old page': [2.1, 2.4, 2.8, 3.0, 3.1, 3.3, 3.4, 3.6, 3.9, 4.1, 4.4, 4.9, 5.6],
		'New page': [1.1, 1.3, 1.4, 1.5, 1.6, 1.6, 1.7, 1.9, 2.0, 2.2, 2.5, 3.1, 3.8]
	};
	const rows = Object.entries(seconds).flatMap(([page, values]) =>
		values.map((value) => ({ page, value }))
	);
	const data = density(rows, { value: 'value', by: 'page', count: 40 });
</script>

<Chart.Root
	{data}
	x="value"
	y="density"
	series="group"
	xFormat={{ maximumFractionDigits: 1 }}
	yFormat={{ maximumFractionDigits: 2 }}
	class="demo-chart"
>
	<Chart.Title>Time to load the page, in seconds</Chart.Title>
	<Chart.Plot>
		<Chart.Grid />
		<Chart.Axis position="bottom" />
		<Chart.Axis position="left" label="Density" />
		<Chart.Area />
	</Chart.Plot>
	<Chart.Legend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

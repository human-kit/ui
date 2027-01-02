<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleLog } from '@human-kit/ui/chart/scales/log';
	import { scalePoint } from '@human-kit/ui/chart/scales/point';

	const data = [
		{ year: '2019', users: 40 },
		{ year: '2020', users: 210 },
		{ year: '2021', users: 1300 },
		{ year: '2022', users: 5200 },
		{ year: '2023', users: 31000 },
		{ year: '2024', users: 120000 },
		{ year: '2025', users: 410000 }
	];
</script>

<Chart.Root
	{data}
	x="year"
	y="users"
	yLabel="Users"
	xScale={{ type: scalePoint }}
	yScale={{ type: scaleLog, zero: false, nice: true }}
	class="demo-chart"
>
	<Chart.Title>Users by year, on a logarithmic scale</Chart.Title>
	<Chart.Plot>
		<Chart.Grid />
		<Chart.Axis position="bottom" />
		<Chart.Axis position="left" />
		<Chart.Line />
	</Chart.Plot>
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

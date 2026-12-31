<script lang="ts">
	import { Chart } from '@human-kit/ui';

	const data = [
		{ from: 'Solar', to: 'Grid', energy: 180 },
		{ from: 'Wind', to: 'Grid', energy: 240 },
		{ from: 'Gas', to: 'Grid', energy: 130 },
		{ from: 'Gas', to: 'Heat', energy: 90 },
		{ from: 'Grid', to: 'Homes', energy: 210 },
		{ from: 'Grid', to: 'Industry', energy: 230 },
		{ from: 'Grid', to: 'Transport', energy: 110 },
		{ from: 'Heat', to: 'Homes', energy: 65 },
		{ from: 'Heat', to: 'Industry', energy: 25 }
	];
</script>

<Chart.Root height={300} class="demo-chart">
	<Chart.Title>Energy of a region, from the source to the use, in GWh</Chart.Title>
	<Chart.Plot>
		<Chart.Sankey {data} source="from" target="to" value="energy" valueLabel="GWh" />
	</Chart.Plot>
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

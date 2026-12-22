<script lang="ts">
	import { Chart } from '@human-kit/ui';

	const data = [
		{ id: 'Kitchen' },
		{ id: 'Heating' },
		{ id: 'Living room' },
		{ id: 'Oven', in: 'Kitchen', energy: 310 },
		{ id: 'Refrigerator', in: 'Kitchen', energy: 240 },
		{ id: 'Dishwasher', in: 'Kitchen', energy: 170 },
		{ id: 'Kettle', in: 'Kitchen', energy: 60 },
		{ id: 'Heat pump', in: 'Heating', energy: 720 },
		{ id: 'Hot water', in: 'Heating', energy: 410 },
		{ id: 'Television', in: 'Living room', energy: 190 },
		{ id: 'Lamps', in: 'Living room', energy: 120 },
		{ id: 'Router', in: 'Living room', energy: 80 }
	];
</script>

<Chart.Root height={300} class="demo-chart">
	<Chart.Title>Energy per year in a house</Chart.Title>
	<Chart.Plot>
		<Chart.Icicle
			{data}
			key="id"
			parent="in"
			value="energy"
			valueLabel="kWh"
			orientation="horizontal"
		/>
	</Chart.Plot>
	<Chart.Legend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

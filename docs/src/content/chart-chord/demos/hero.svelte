<script lang="ts">
	import { Chart } from '@human-kit/ui';

	const data = [
		{ from: 'North', to: 'Center', people: 42 },
		{ from: 'North', to: 'Coast', people: 26 },
		{ from: 'Center', to: 'Coast', people: 58 },
		{ from: 'Center', to: 'North', people: 18 },
		{ from: 'Coast', to: 'Center', people: 35 },
		{ from: 'Coast', to: 'South', people: 14 },
		{ from: 'South', to: 'Center', people: 47 },
		{ from: 'South', to: 'Coast', people: 22 }
	];
</script>

<Chart.Root height={320} class="demo-chart">
	<Chart.Title>People who moved to a different region, in thousands</Chart.Title>
	<Chart.Plot>
		<Chart.Chord {data} source="from" target="to" value="people" valueLabel="Thousands" />
	</Chart.Plot>
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

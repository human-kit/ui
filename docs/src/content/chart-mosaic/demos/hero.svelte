<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';

	const plans = {
		Europe: { Free: 180, Team: 140, Business: 100 },
		America: { Free: 90, Team: 110, Business: 120 },
		Asia: { Free: 130, Team: 40, Business: 20 },
		Africa: { Free: 60, Team: 15, Business: 5 }
	};
	const data = Object.entries(plans).flatMap(([region, counts]) =>
		Object.entries(counts).map(([plan, customers]) => ({ region, plan, customers }))
	);
</script>

<Chart.Root
	data={[]}
	xScale={{ type: scaleBand }}
	yFormat={{ style: 'percent' }}
	class="demo-chart"
>
	<Chart.Title>Customers by region and plan</Chart.Title>
	<Chart.Plot>
		<Chart.Axis position="left" />
		<Chart.Mosaic {data} x="region" y="customers" series="plan" valueLabel="Customers" />
	</Chart.Plot>
	<Chart.Legend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

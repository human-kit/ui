<script lang="ts">
	import { Chart } from '@human-kit/ui';

	const data = [
		{ name: 'City S', type: 'Electric', range: 265, power: 70, weight: 1210, price: 24 },
		{ name: 'City L', type: 'Electric', range: 390, power: 115, weight: 1540, price: 34 },
		{ name: 'Tour E', type: 'Electric', range: 540, power: 210, weight: 2060, price: 58 },
		{ name: 'Mini', type: 'Petrol', range: 620, power: 52, weight: 940, price: 15 },
		{ name: 'Family', type: 'Petrol', range: 780, power: 96, weight: 1350, price: 27 },
		{ name: 'Estate', type: 'Petrol', range: 860, power: 135, weight: 1590, price: 38 },
		{ name: 'Sport', type: 'Petrol', range: 590, power: 225, weight: 1420, price: 62 }
	];
</script>

<Chart.Root data={[]} class="demo-chart">
	<Chart.Title>Seven cars and four of their values (up is better)</Chart.Title>
	<Chart.Plot>
		<Chart.Parallel
			{data}
			series="type"
			label={(car) => car.name}
			dimensions={[
				{ value: 'range', label: 'Range', format: (km) => `${km} km` },
				{ value: 'power', label: 'Power', format: (kw) => `${kw} kW` },
				{ value: 'weight', label: 'Weight', domain: [2200, 800], format: (kg) => `${kg} kg` },
				{ value: 'price', label: 'Price', domain: [70, 10], format: (eur) => `€${eur}k` }
			]}
		/>
	</Chart.Plot>
	<Chart.Legend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

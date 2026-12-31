<script lang="ts">
	import { Chart } from '@human-kit/ui';

	const data = [
		{ city: 'Arlo', income: 21, age: 71, people: 3.2, coast: 'Inland' },
		{ city: 'Benton', income: 34, age: 76, people: 1.1, coast: 'Coast' },
		{ city: 'Carden', income: 48, age: 79, people: 8.6, coast: 'Coast' },
		{ city: 'Dover', income: 15, age: 66, people: 5.4, coast: 'Inland' },
		{ city: 'Elton', income: 57, age: 82, people: 2.3, coast: 'Coast' },
		{ city: 'Farrow', income: 29, age: 73, people: 0.6, coast: 'Inland' },
		{ city: 'Granby', income: 41, age: 75, people: 4.1, coast: 'Inland' }
	];
</script>

<Chart.Root
	xLabel="Income"
	yLabel="Age"
	xScale={{ domain: [10, 65] }}
	yScale={{ domain: [62, 86] }}
	class="demo-chart"
>
	<Chart.Title>Income, life expectancy and population of seven cities</Chart.Title>
	<Chart.Plot>
		<Chart.Grid />
		<Chart.Axis position="bottom" label="Income (thousands)" />
		<Chart.Axis position="left" label="Life expectancy (years)" />
		<Chart.Bubble
			{data}
			x="income"
			y="age"
			size="people"
			series="coast"
			label={(row) => row.city}
			sizeLabel="Millions of people"
		/>
	</Chart.Plot>
	<Chart.Legend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

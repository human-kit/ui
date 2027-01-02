<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';

	const ages = ['75+', '60–74', '45–59', '30–44', '15–29', '0–14'];
	const people = { Women: [48, 71, 84, 92, 78, 63], Men: [33, 64, 82, 94, 82, 66] };
	// One side of the pyramid has negative values. The format writes them without the sign.
	const data = ages.flatMap((age, i) => [
		{ age, sex: 'Women', people: -people.Women[i] },
		{ age, sex: 'Men', people: people.Men[i] }
	]);
</script>

<Chart.Root
	{data}
	x="people"
	y="age"
	series="sex"
	yScale={{ type: scaleBand, padding: 0.1 }}
	xScale={{ domain: [-100, 100] }}
	xFormat={(value) => `${Math.abs(Number(value))}`}
	class="demo-chart"
>
	<Chart.Title>Population by age, in thousands</Chart.Title>
	<Chart.Plot>
		<Chart.Grid axis="x" />
		<Chart.Axis position="bottom" />
		<Chart.Axis position="left" />
		<Chart.Bar layout="stacked" />
	</Chart.Plot>
	<Chart.Legend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

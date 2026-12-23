<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleTime } from '@human-kit/ui/chart/scales/time';

	type Reading = { day: Date; city: string; degrees: number };
	const cities: Record<string, number[]> = {
		Lisbon: [16, 17, 19, 18, 21, 23, 22, 24],
		Madrid: [12, 15, 18, 20, 22, 21, 25, 27],
		Oslo: [3, 5, 4, 7, 9, 8, 11, 12]
	};
	const data: Reading[] = Object.entries(cities).flatMap(([city, values]) =>
		values.map((degrees, i) => ({ day: new Date(2025, 3, 1 + i * 4), city, degrees }))
	);
</script>

<Chart.Root
	{data}
	x="day"
	y="degrees"
	series="city"
	xScale={{ type: scaleTime }}
	yFormat={{ style: 'unit', unit: 'celsius' }}
	height={240}
	class="demo-chart"
>
	<Chart.Title>Temperature in three cities</Chart.Title>
	<Chart.Plot>
		<Chart.Grid />
		<Chart.Axis position="bottom" />
		<Chart.Axis position="left" />
		<Chart.Line />
	</Chart.Plot>
	<Chart.Legend />
	<Chart.Tooltip mode="x" />
	<Chart.DataTable />
</Chart.Root>

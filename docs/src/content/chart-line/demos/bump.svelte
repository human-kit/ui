<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scalePoint } from '@human-kit/ui/chart/scales/point';

	const ranks = {
		Falcons: [3, 2, 1, 1, 2],
		Rivers: [1, 1, 2, 3, 1],
		Comets: [4, 4, 3, 2, 3],
		Harbor: [2, 3, 4, 4, 4]
	};
	const data = Object.entries(ranks).flatMap(([team, places]) =>
		places.map((rank, i) => ({ team, season: `${2021 + i}`, rank }))
	);
</script>

<!-- The first place is at the top: the domain goes from the last place to the first one. -->
<Chart.Root
	{data}
	x="season"
	y="rank"
	series="team"
	yLabel="Rank"
	xScale={{ type: scalePoint, padding: 0.15 }}
	yScale={{ domain: [4.4, 0.6], nice: false }}
	height={230}
	class="demo-chart"
>
	<Chart.Title>Rank of the teams at the end of each season</Chart.Title>
	<Chart.Plot>
		<Chart.Axis position="bottom" />
		<Chart.Axis position="left" label="Rank" />
		<Chart.Line r={5} />
	</Chart.Plot>
	<Chart.Legend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

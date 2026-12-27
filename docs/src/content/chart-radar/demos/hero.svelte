<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';

	const skills = ['Speed', 'Range', 'Comfort', 'Price', 'Safety', 'Space'];
	const models = { Compact: [62, 58, 70, 92, 78, 45], Family: [54, 81, 85, 60, 90, 93] };
	const data = Object.entries(models).flatMap(([model, scores]) =>
		scores.map((score, i) => ({ model, skill: skills[i], score }))
	);
</script>

<Chart.Root
	{data}
	x="skill"
	y="score"
	series="model"
	xScale={{ type: scaleBand }}
	yScale={{ domain: [0, 100] }}
	height={320}
	class="demo-chart"
>
	<Chart.Title>Scores of two cars</Chart.Title>
	<Chart.Plot>
		<Chart.Radar />
	</Chart.Plot>
	<Chart.Legend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

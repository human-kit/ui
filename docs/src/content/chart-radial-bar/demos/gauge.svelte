<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';

	const data = [{ part: 'Disk', used: 72 }];
</script>

<Chart.Root
	{data}
	x="part"
	y="used"
	yLabel="Used (%)"
	xScale={{ type: scaleBand }}
	yScale={{ domain: [0, 100] }}
	height={240}
	class="demo-chart"
>
	<Chart.Title>Use of the disk</Chart.Title>
	<Chart.Plot>
		<Chart.RadialBar start={-120} end={120} inner={0.75} padding={0} labels={false} />
		<text x="50%" y="125" text-anchor="middle" aria-hidden="true" class="demo-gauge-value">
			{data[0].used}%
		</text>
	</Chart.Plot>
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

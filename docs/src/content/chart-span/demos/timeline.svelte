<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';
	import { scaleTime } from '@human-kit/ui/chart/scales/time';

	const day = (month: number, date: number) => new Date(2026, month - 1, date);
	const data = [
		{ task: 'Research', start: day(1, 5), end: day(1, 23) },
		{ task: 'Design', start: day(1, 19), end: day(2, 13) },
		{ task: 'Build', start: day(2, 9), end: day(3, 27) },
		{ task: 'Test', start: day(3, 9), end: day(4, 10) },
		{ task: 'Launch', start: day(4, 10), end: day(4, 17) }
	];
</script>

<Chart.Root
	xScale={{ type: scaleTime, zero: false, nice: false }}
	yScale={{ type: scaleBand, padding: 0.35 }}
	height={220}
	class="demo-chart"
>
	<Chart.Title>Plan of the project</Chart.Title>
	<Chart.Plot>
		<Chart.Grid axis="x" />
		<Chart.Span {data} y="task" start="start" end="end" valueLabel="Dates" radius={4} />
		<Chart.Axis position="bottom" />
		<Chart.Axis position="left" />
	</Chart.Plot>
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

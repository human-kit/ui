<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';
	import { scaleWeek } from '@human-kit/ui/chart/scales/week';
	import { calendarDays } from '@human-kit/ui/chart/transforms/calendar';

	// One row for each day with commits.
	const commits = Array.from({ length: 170 }, (_, i) => ({
		date: new Date(2026, 0, 6 + i),
		count: (i * i * 7 + i * 3) % 13
	})).filter((row) => row.count > 2);

	const data = calendarDays(commits, {
		date: 'date',
		value: 'count',
		fill: 0,
		locale: 'en-US'
	});
	const day = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' });
</script>

<Chart.Root
	{data}
	x="week"
	y="weekday"
	xScale={{ type: scaleWeek, padding: 0.15 }}
	yScale={{ type: scaleBand, padding: 0.15 }}
	height={190}
	class="demo-chart"
>
	<Chart.Title>Commits per day</Chart.Title>
	<Chart.Plot>
		<Chart.Axis position="top" tickSize={0} />
		<Chart.Axis position="left" tickSize={0} />
		<Chart.Cell
			{data}
			value="value"
			valueLabel="Commits"
			label={(row) => day.format(row.date)}
			steps={[1, 4, 6, 8]}
			radius={2}
		/>
	</Chart.Plot>
	<Chart.ColorLegend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

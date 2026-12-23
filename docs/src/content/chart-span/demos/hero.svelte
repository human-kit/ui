<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { scaleBand } from '@human-kit/ui/chart/scales/band';
	import { waterfall } from '@human-kit/ui/chart/transforms/waterfall';

	// Short names: on a phone, each of the seven bands is about 37 pixels wide.
	const rows = [
		{ item: 'Sales', amount: 420 },
		{ item: 'Other', amount: 130 },
		{ item: 'Tax', amount: -45 },
		{ item: 'Net', total: true },
		{ item: 'Wages', amount: -260 },
		{ item: 'Rent', amount: -80 },
		{ item: 'Profit', total: true }
	];
	const data = waterfall(rows, { value: 'amount', total: 'total' });
	const change = new Intl.NumberFormat('en-US', { signDisplay: 'exceptZero' });
	// The first bar starts at zero, as a total does.
	const kind = (row: (typeof data)[number]) =>
		row.start === 0 ? 'Total' : row.end < row.start ? 'Decrease' : 'Increase';
</script>

<Chart.Root xScale={{ type: scaleBand }} class="demo-chart">
	<Chart.Title>From sales to profit, in thousands</Chart.Title>
	<Chart.Plot>
		<Chart.Grid />
		<Chart.Span
			{data}
			x="item"
			start="start"
			end="end"
			label={(row) => (row.total ? `Total ${row.end}` : change.format(row.end - row.start))}
			category={kind}
			connectors
		/>
		<Chart.Axis position="bottom" />
		<Chart.Axis position="left" />
	</Chart.Plot>
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>

<!--
	A check of the types of the charts of a grid. `pnpm check` reads this file. It does not run. Each
	wrong use has a directive, and `check` fails when it has no error.
-->
<script lang="ts">
	import { charting, GridChart } from './chart/index.js';
	import { Grid, chartFor, gridFor, type ChartModel } from './index.js';

	type Order = { id: number; country: string; total: number };
	let { orders }: { orders: Order[] } = $props();

	const grid = gridFor(() => orders, { charting });
	const plain = gridFor(() => orders);
	let chart = $state.raw(
		chartFor(() => orders, { category: 'country', series: ['total', '$count'] })
	);
	// svelte-ignore state_referenced_locally
	const wrong = chartFor(orders, {
		// @ts-expect-error `region` is not a column.
		category: 'region'
	});

	function correct() {
		grid.chart.open({ type: 'bar', category: 'country', series: ['total'], crossFilter: true });
		grid.chart.close();
		grid.chart.set(chart);
		grid.chart.read().data.map((d) => d.v.toFixed(0));
		void grid.chart.svg({ background: 'transparent' });
		void grid.chart.png({ scale: 3 });
		void grid.chart.download('png', 'sales.png');
		grid.chart.isOpen.valueOf();
		grid.chart.model.title?.toUpperCase();
		// @ts-expect-error `region` is not a column.
		grid.chart.set({ category: 'region' });
		// @ts-expect-error A pie is a type, a cake is not.
		grid.chart.open({ type: 'cake' });
		// @ts-expect-error A grid without `charting` has no charts.
		plain.chart.open();
		return wrong;
	}
	const saved: ChartModel = { type: 'line' };
</script>

<button onclick={correct}>{saved.type}</button>

<Grid {grid} bind:chart aria-label="Orders" />
<GridChart {grid} height={200} settings={false} />

<Grid
	items={orders}
	{charting}
	aria-label="Orders"
	chart={{ category: 'total' }}
	onChartChange={(model) => model.series?.join()}
/>

<Grid
	items={orders}
	aria-label="Orders"
	// @ts-expect-error `chart` needs `charting`.
	chart={{}}
/>

<Grid
	items={orders}
	{charting}
	columns={[{ accessorKey: 'country' }, { accessorKey: 'total' }]}
	aria-label="Orders"
	// @ts-expect-error `region` is not a column.
	chart={{ series: ['region'] }}
/>

<GridChart
	// @ts-expect-error A handle without `charting` has no chart to show.
	grid={plain}
/>

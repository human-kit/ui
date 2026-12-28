<script lang="ts">
	import { Button } from '@human-kit/ui';
	import { chartFor, Grid, gridFor } from '@human-kit/ui/grid';
	import { charting, GridChart } from '@human-kit/ui/grid/chart';
	import { ranges } from '@human-kit/ui/grid/range';

	const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'];
	const sales = months.map((month, i) => ({
		id: i + 1,
		month,
		north: 40 + ((i * 17) % 35) + i * 3,
		south: 30 + ((i * 29) % 40),
		west: 55 + ((i * 11) % 25)
	}));

	const grid = gridFor(sales, { charting, ranges });
	let chart = $state.raw(chartFor(sales, { category: 'month' }));

	const button =
		'inline-flex h-8 items-center border border-neutral-300 bg-white px-3 text-sm text-neutral-900 transition-colors duration-100 outline-none hover:bg-neutral-100 data-pressed:bg-neutral-200 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid pointer-coarse:h-10 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:data-[focus-visible=true]:outline-white';
</script>

<div class="flex w-full min-w-0 flex-col gap-3">
	<div class="flex flex-wrap items-center gap-2">
		<Button.Root onclick={() => grid.chart.open()} class={button}>Chart in a dialog</Button.Root>
		<Button.Root onclick={() => grid.chart.download('png', 'sales.png')} class={button}>
			Download image
		</Button.Root>
		<span class="text-sm text-neutral-600 dark:text-neutral-400">
			Drag over some cells to chart them. With a finger, tap a cell and drag its circle.
		</span>
	</div>

	<Grid
		{grid}
		bind:chart
		aria-label="Sales per month"
		class="demo-grid"
		style="height: 260px"
		columns={[
			{ accessorKey: 'month', header: 'Month', rowHeader: true, width: 80 },
			{ accessorKey: 'north', header: 'North', align: 'right', width: '1fr', minWidth: 80 },
			{ accessorKey: 'south', header: 'South', align: 'right', width: '1fr', minWidth: 80 },
			{ accessorKey: 'west', header: 'West', align: 'right', width: '1fr', minWidth: 80 }
		]}
	/>
	<GridChart {grid} height={240} />
</div>

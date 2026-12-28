<script lang="ts">
	import { Button } from '@human-kit/ui';
	import { Grid, gridFor } from '@human-kit/ui/grid';
	import { columnMoving } from '@human-kit/ui/grid/column-move';
	import { menus } from '@human-kit/ui/grid/menu';

	const clients = ['Aurora', 'Borealis', 'Cumulus', 'Delta', 'Equinox', 'Fathom', 'Granite'];
	const countries = ['Argentina', 'Brazil', 'Chile', 'Peru'];
	const states = ['Paid', 'Open', 'Late'];
	const orders = Array.from({ length: 100 }, (_, i) => ({
		id: i + 1,
		client: `${clients[(i * 3) % 7]} ${1 + (i % 40)}`,
		country: countries[(i * 7) % 4],
		status: states[(i * 5) % 3],
		units: 1 + ((i * 13) % 20),
		total: 40 + ((i * 7919) % 8000) / 4
	}));
	const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

	const grid = gridFor(orders, { columnMoving, menus });

	const button =
		'inline-flex h-8 items-center border border-neutral-300 bg-white px-3 text-sm text-neutral-900 transition-colors duration-100 outline-none hover:bg-neutral-100 aria-disabled:opacity-40 aria-disabled:hover:bg-white data-pressed:bg-neutral-200 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid pointer-coarse:h-10 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:hover:bg-neutral-800 dark:aria-disabled:hover:bg-neutral-900 dark:data-pressed:bg-neutral-700 dark:data-[focus-visible=true]:outline-white';
</script>

<div class="flex w-full min-w-0 flex-col gap-3">
	<div class="flex flex-wrap items-center gap-2">
		<Button.Root onclick={() => grid.menus.openChooser()} class={button}>Columns</Button.Root>
		<Button.Root onclick={() => grid.menus.reset()} class={button}>Reset</Button.Root>
	</div>

	<Grid
		{grid}
		aria-label="Orders"
		class="demo-grid"
		style="height: 320px"
		columns={[
			{
				accessorKey: 'client',
				header: 'Client',
				resizable: true,
				defaultWidth: 150,
				rowHeader: true
			},
			{ accessorKey: 'country', header: 'Country', resizable: true, defaultWidth: 130 },
			{ accessorKey: 'status', header: 'Status', resizable: true, defaultWidth: 110 },
			{
				accessorKey: 'units',
				header: 'Units',
				align: 'right',
				resizable: true,
				defaultWidth: 100,
				minWidth: 70,
				maxWidth: 160
			},
			{
				accessorKey: 'total',
				header: 'Total',
				align: 'right',
				resizable: true,
				defaultWidth: 130,
				format: (total) => money.format(total)
			}
		]}
	/>
</div>

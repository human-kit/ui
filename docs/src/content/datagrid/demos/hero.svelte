<script lang="ts">
	import { Button, Progress, SearchField } from '@human-kit/ui';
	import { sparklineCell } from '@human-kit/ui/chart/sparkline';
	import { Grid, gridFor } from '@human-kit/ui/grid';
	import { filtering } from '@human-kit/ui/grid/filter';

	const names = ['Ada', 'Grace', 'Alan', 'Edsger', 'Barbara', 'Donald', 'Radia', 'Ken'];
	const surnames = ['Lovelace', 'Hopper', 'Turing', 'Dijkstra', 'Liskov', 'Knuth', 'Perlman'];
	const states = ['Paid', 'Open', 'Late'];

	const orders = Array.from({ length: 500 }, (_, i) => ({
		id: i + 1,
		customer: `${names[i % 8]} ${surnames[(i * 3) % 7]}`,
		status: states[(i * 7) % 3],
		total: 40 + ((i * 7919) % 8000) / 4,
		shipped: (i * 37) % 101,
		sales: Array.from({ length: 12 }, (_, month) => 20 + ((i * 13 + month * month * 7) % 60))
	}));
	const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
	const sum = money.format(orders.reduce((all, order) => all + order.total, 0));

	const grid = gridFor(orders, { filtering });
	let search = $state('');

	const badges = new Map([
		['Paid', 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'],
		['Open', 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'],
		['Late', 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300']
	]);
</script>

{#snippet totalSum()}<strong>{sum}</strong>{/snippet}

<div class="flex w-full min-w-0 flex-col gap-3">
	<div class="flex flex-wrap items-center gap-2">
		<SearchField.Root bind:value={search} class="group min-w-40 flex-1">
			<SearchField.Input
				aria-label="Search orders"
				placeholder="Search orders"
				class="h-8 w-full max-w-60 border border-neutral-300 bg-white px-2 text-sm text-neutral-900 outline-none placeholder:text-neutral-500 focus:border-neutral-900 pointer-coarse:h-10 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:placeholder:text-neutral-400 dark:focus:border-white"
			/>
		</SearchField.Root>
		<span class="text-sm text-neutral-600 tabular-nums dark:text-neutral-400">
			{grid.selectedRows.length} selected
		</span>
		<Button.Root
			disabled={grid.selectedRows.length === 0}
			focusableWhenDisabled
			onclick={() => grid.clearSelection()}
			class="inline-flex h-8 items-center border border-neutral-300 bg-white px-3 text-sm text-neutral-900 transition-colors duration-100 outline-none hover:bg-neutral-100 aria-disabled:opacity-40 aria-disabled:hover:bg-white data-pressed:bg-neutral-200 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid pointer-coarse:h-10 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:hover:bg-neutral-800 dark:aria-disabled:hover:bg-neutral-900 dark:data-pressed:bg-neutral-700 dark:data-[focus-visible=true]:outline-white"
		>
			Clear
		</Button.Root>
	</div>

	<Grid
		{grid}
		aria-label="Orders"
		class="demo-grid"
		style="height: 360px"
		rowHeight={36}
		selectionMode="multiple"
		quickFilter={search}
		columns={[
			{ id: 'select', kind: 'selection', width: 44, pin: 'left' },
			{
				accessorKey: 'customer',
				header: 'Customer',
				rowHeader: true,
				sortable: true,
				width: 120,
				pin: 'left'
			},
			{ accessorKey: 'status', header: 'Status', sortable: true, width: 100 },
			{
				accessorKey: 'total',
				header: 'Total',
				sortable: true,
				align: 'right',
				width: 112,
				format: (total) => money.format(total)
			},
			{
				accessorKey: 'shipped',
				header: 'Shipped',
				sortable: true,
				width: '1fr',
				minWidth: 96
			},
			{
				accessorKey: 'sales',
				header: 'Sales',
				width: 96,
				cell: sparklineCell({ type: 'column', height: 22 })
			}
		]}
		footer={[{ customer: 'Total', total: totalSum }]}
	>
		{#snippet cell_status({ value })}
			<span class="px-1.5 py-0.5 text-xs font-medium {badges.get(value)}">{value}</span>
		{/snippet}
		{#snippet cell_shipped({ value })}
			<Progress.Root {value} aria-label="Shipped" class="flex h-full items-center gap-2">
				<Progress.Track class="h-1.5 min-w-0 flex-1 bg-neutral-200 dark:bg-neutral-700">
					<Progress.Indicator
						class="bg-neutral-900 data-[complete=true]:bg-emerald-600 dark:bg-neutral-100 dark:data-[complete=true]:bg-emerald-400"
					/>
				</Progress.Track>
				<Progress.Value class="w-9 text-end text-xs" />
			</Progress.Root>
		{/snippet}
	</Grid>
</div>

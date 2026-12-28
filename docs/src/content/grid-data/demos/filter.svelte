<script lang="ts">
	import { Button, SearchField, Switch } from '@human-kit/ui';
	import { Grid, gridFor } from '@human-kit/ui/grid';
	import { filtering } from '@human-kit/ui/grid/filter';
	import { menus } from '@human-kit/ui/grid/menu';
	import { multiSort } from '@human-kit/ui/grid/sort';

	const clients = ['Aurora', 'Borealis', 'Cumulus', 'Delta', 'Equinox', 'Fathom', 'Granite'];
	const countries = ['Argentina', 'Brazil', 'Chile', 'Mexico', 'Peru', 'Uruguay'];
	const states = ['Paid', 'Open', 'Late'];
	const orders = Array.from({ length: 2000 }, (_, i) => ({
		id: i + 1,
		client: `${clients[(i * 3) % 7]} ${1 + (i % 40)}`,
		country: countries[(i * 5) % 6],
		status: states[(i * 7) % 3],
		total: 40 + ((i * 7919) % 8000) / 4,
		due: new Date(2025, i % 12, 1 + ((i * 11) % 28))
	}));
	const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
	const day = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' });

	const grid = gridFor(orders, { filtering, menus, sorting: multiSort });
	let search = $state('');
	let row = $state(false);

	const button =
		'inline-flex h-8 items-center border border-neutral-300 bg-white px-3 text-sm text-neutral-900 transition-colors duration-100 outline-none hover:bg-neutral-100 aria-disabled:opacity-40 aria-disabled:hover:bg-white data-pressed:bg-neutral-200 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid pointer-coarse:h-10 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:hover:bg-neutral-800 dark:aria-disabled:hover:bg-neutral-900 dark:data-pressed:bg-neutral-700 dark:data-[focus-visible=true]:outline-white';
</script>

<div class="flex w-full min-w-0 flex-col gap-3">
	<div class="flex flex-wrap items-center gap-2">
		<SearchField.Root bind:value={search} class="min-w-40 flex-1">
			<SearchField.Input
				aria-label="Search the orders"
				placeholder="Search all columns"
				class="h-8 w-full max-w-56 border border-neutral-300 bg-white px-2 text-sm text-neutral-900 outline-none placeholder:text-neutral-500 focus:border-neutral-900 pointer-coarse:h-10 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:placeholder:text-neutral-400 dark:focus:border-white"
			/>
		</SearchField.Root>
		<Button.Root onclick={() => grid.filtering.openBuilder()} class={button}>Builder</Button.Root>
		<Button.Root
			disabled={!grid.filtering.active}
			focusableWhenDisabled
			onclick={() => grid.filtering.clear()}
			class={button}
		>
			Clear filters
		</Button.Root>
		<div class="flex items-center gap-2 text-sm text-neutral-900 dark:text-white">
			<Switch.Root
				id="grid-filter-row"
				checked={row}
				onCheckedChange={(next) => (row = next)}
				class="touch-target group inline-flex h-4.5 w-7.5 shrink-0 cursor-pointer items-center border border-transparent bg-neutral-500 p-px transition-colors duration-100 outline-none data-[checked=true]:bg-neutral-900 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid dark:data-[checked=true]:bg-white dark:data-[focus-visible=true]:outline-white"
			>
				<Switch.Thumb
					class="block size-3.5 bg-white transition-transform duration-150 group-data-[checked=true]:translate-x-3 rtl:group-data-[checked=true]:-translate-x-3 motion-reduce:transition-none dark:bg-neutral-900"
				/>
			</Switch.Root>
			<label for="grid-filter-row" class="cursor-pointer select-none">Filter row</label>
		</div>
	</div>

	<Grid
		{grid}
		aria-label="Orders"
		class="demo-grid"
		style="height: 380px"
		quickFilter={search}
		filterDisplay={row ? 'both' : 'menu'}
		columns={[
			{
				accessorKey: 'client',
				header: 'Client',
				rowHeader: true,
				sortable: true,
				width: '1fr',
				minWidth: 150
			},
			{ accessorKey: 'country', header: 'Country', sortable: true, width: 140, filter: 'set' },
			{ accessorKey: 'status', header: 'Status', sortable: true, width: 120, filter: 'set' },
			{
				accessorKey: 'total',
				header: 'Total',
				align: 'right',
				sortable: true,
				width: 130,
				format: (total) => money.format(total)
			},
			{
				accessorKey: 'due',
				header: 'Due',
				sortable: true,
				width: 140,
				format: (due) => day.format(due)
			}
		]}
	/>
</div>

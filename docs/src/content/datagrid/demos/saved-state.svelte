<script lang="ts">
	import { Button } from '@human-kit/ui';
	import { defineColumns, Grid } from '@human-kit/ui/grid';
	import { columnMoving } from '@human-kit/ui/grid/column-move';
	import { defineState } from '@human-kit/ui/grid/data';
	import { multiSort } from '@human-kit/ui/grid/sort';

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

	const columns = defineColumns(orders, [
		{ accessorKey: 'client', header: 'Client', sortable: true, resizable: true, defaultWidth: 150 },
		{
			accessorKey: 'country',
			header: 'Country',
			sortable: true,
			resizable: true,
			defaultWidth: 130
		},
		{ accessorKey: 'status', header: 'Status', sortable: true, resizable: true, defaultWidth: 110 },
		{
			accessorKey: 'units',
			header: 'Units',
			align: 'right',
			sortable: true,
			resizable: true,
			defaultWidth: 100
		}
	]);
	const layout = defineState(columns);

	const first = layout.parse(null).values;
	let order = $state.raw(first.order);
	let widths = $state.raw(first.widths);
	let sort = $state.raw(first.sort);
	let saved = $state('');

	const restore = (text: string | null) => {
		({ order, widths, sort } = layout.parse(text).values);
	};

	const button =
		'inline-flex h-8 items-center border border-neutral-300 bg-white px-3 text-sm text-neutral-900 transition-colors duration-100 outline-none hover:bg-neutral-100 aria-disabled:opacity-40 aria-disabled:hover:bg-white data-pressed:bg-neutral-200 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid pointer-coarse:h-10 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:hover:bg-neutral-800 dark:aria-disabled:hover:bg-neutral-900 dark:data-pressed:bg-neutral-700 dark:data-[focus-visible=true]:outline-white';
</script>

<div class="flex w-full min-w-0 flex-col gap-3">
	<div class="flex flex-wrap items-center gap-2">
		<Button.Root
			onclick={() => (saved = JSON.stringify(layout.save({ order, widths, sort })))}
			class={button}
		>
			Save
		</Button.Root>
		<Button.Root
			disabled={!saved}
			focusableWhenDisabled
			onclick={() => restore(saved)}
			class={button}
		>
			Restore
		</Button.Root>
		<Button.Root onclick={() => restore(null)} class={button}>Reset</Button.Root>
	</div>

	<Grid
		items={orders}
		{columns}
		aria-label="Orders"
		class="demo-grid"
		style="height: 260px"
		{columnMoving}
		sorting={multiSort}
		bind:columnOrder={order}
		bind:columnWidths={widths}
		bind:sortDescriptors={sort}
	/>
	<p class="font-mono text-xs break-all text-neutral-600 dark:text-neutral-400">
		{saved || 'Move, resize or sort a column. Then save.'}
	</p>
</div>

<script lang="ts">
	import { Button, SearchField } from '@human-kit/ui';
	import { defineColumns, filterFor, Grid, gridFor, sortsFor } from '@human-kit/ui/grid';
	import { filtering } from '@human-kit/ui/grid/filter';
	import { menus } from '@human-kit/ui/grid/menu';
	import { GridPagination, pagination } from '@human-kit/ui/grid/pagination';
	import { multiSort } from '@human-kit/ui/grid/sort';
	import { GridStatusBar } from '@human-kit/ui/grid/status-bar';
	import Search from '@lucide/svelte/icons/search';
	import X from '@lucide/svelte/icons/x';
	import {
		categoryName,
		customers,
		makeOrders,
		money,
		shortDate,
		statusName,
		whole
	} from '../lib/data';
	import Section from '../lib/Section.svelte';
	import Seg from '../lib/Seg.svelte';
	import Sheet from '../lib/Sheet.svelte';
	import { createLog, narrow, rowHeight, t } from '../lib/ui.svelte';

	const log = createLog();
	let orders = $state.raw(makeOrders(5000));
	const countryOf = new Map(customers.map((client) => [client.city, client.country]));
	const addSalta = () => {
		const id = Math.max(...orders.map((order) => order.id)) + 1;
		orders = [{ ...orders[0], id, country: 'Argentina', city: 'Salta' }, ...orders];
		log.add(t('Llegó un pedido de Salta', 'An order from Salta arrived'));
	};
	const grid = gridFor(() => orders, { filtering, menus, sorting: multiSort, pagination });

	let display = $state<'menu' | 'row' | 'both'>('both');
	let apply = $state<'auto' | 'button'>('auto');
	let options = $state(false);
	let search = $state('');
	let filter = $state.raw(filterFor(() => orders));
	let sorts = $state.raw(
		sortsFor(
			() => orders,
			[
				{ column: 'country', direction: 'ascending' },
				{ column: 'total', direction: 'descending' }
			]
		)
	);

	let columns = $derived(
		defineColumns(orders, [
			{
				accessorKey: 'id',
				header: t('Pedido', 'Order'),
				defaultWidth: 100,
				resizable: true,
				sortable: true
			},
			{
				accessorKey: 'customer',
				header: t('Cliente', 'Customer'),
				defaultWidth: 190,
				resizable: true,
				sortable: true
			},
			{
				accessorKey: 'country',
				header: t('País', 'Country'),
				defaultWidth: 140,
				resizable: true,
				sortable: true,
				filter: 'set'
			},
			{
				accessorKey: 'city',
				header: t('Ciudad', 'City'),
				defaultWidth: 130,
				resizable: true,
				sortable: true,
				// The list is a tree of countries and cities, and a city that arrives later shows.
				filter: {
					type: 'set',
					newValues: 'show',
					path: (city) => [countryOf.get(city) ?? 'Argentina', city]
				}
			},
			{
				accessorKey: 'category',
				header: t('Rubro', 'Category'),
				defaultWidth: 130,
				resizable: true,
				sortable: true,
				filter: 'set',
				format: (value) => categoryName(value)
			},
			{
				accessorKey: 'date',
				header: t('Fecha', 'Date'),
				defaultWidth: 140,
				resizable: true,
				sortable: true,
				filter: 'date',
				format: (value) => shortDate(value)
			},
			{
				accessorKey: 'units',
				header: t('Unidades', 'Units'),
				align: 'right',
				defaultWidth: 150,
				resizable: true,
				sortable: true,
				format: (value) => whole(value)
			},
			{
				accessorKey: 'total',
				header: 'Total',
				align: 'right',
				defaultWidth: 150,
				resizable: true,
				sortable: true,
				format: (value) => money(value)
			},
			{
				accessorKey: 'status',
				header: t('Estado', 'Status'),
				defaultWidth: 140,
				resizable: true,
				filter: 'set',
				format: (value) => statusName(value)
			},
			{ accessorKey: 'paid', header: t('Cobrado', 'Paid'), defaultWidth: 120, resizable: true }
		])
	);
</script>

{#snippet choices()}
	<Seg
		label={t('Filtros', 'Filters')}
		value={display}
		options={[
			{ id: 'menu', name: t('En menú', 'In menu') },
			{ id: 'row', name: t('En fila', 'In a row') },
			{ id: 'both', name: t('Ambos', 'Both') }
		]}
		onchange={(next) => (display = next)}
	/>
	<Seg
		label={t('Aplicar', 'Apply')}
		value={apply}
		options={[
			{ id: 'auto', name: t('Al escribir', 'As you type') },
			{ id: 'button', name: t('Con botón', 'With a button') }
		]}
		onchange={(next) => (apply = next)}
	/>
{/snippet}
{#snippet actions()}
	<Button.Root
		class="k-btn"
		onclick={() =>
			grid.filtering.set({
				and: [
					{ field: 'country', op: 'in', value: ['Argentina', 'Uruguay'] },
					{ field: 'total', op: '>', value: 300000 }
				]
			})}
	>
		{t('Ventas grandes del Río de la Plata', 'Large River Plate sales')}
	</Button.Root>
	<Button.Root
		class="k-btn"
		onclick={(event) => {
			options = false;
			// The button in the sheet goes away with it.
			grid.filtering.openBuilder(narrow.current ? undefined : event.currentTarget);
		}}
	>
		{t('Armar condición', 'Build a condition')}
	</Button.Root>
	<Button.Root
		class="k-btn"
		onclick={() => {
			search = '';
			grid.filtering.clear();
			grid.sorting.set([]);
		}}
	>
		{t('Limpiar todo', 'Clear all')}
	</Button.Root>
	<Button.Root class="k-btn" onclick={addSalta}>
		{t('Agregar un pedido de Salta', 'Add an order from Salta')}
	</Button.Root>
{/snippet}

<Section id="filter" {log}>
	{#if narrow.current}
		<!-- A phone: the search and one button. The rest is in a sheet, so the grid shows at once. -->
		<div class="flex items-center gap-2">
			<SearchField.Root bind:value={search} class="k-box min-w-0 flex-1">
				<Search class="text-muted-foreground size-3.5 shrink-0" />
				<SearchField.Input
					class="k-bare"
					aria-label={t('Buscar en todas las columnas', 'Search all the columns')}
					placeholder={t('Buscar en todo', 'Search everything')}
				/>
				<SearchField.Clear
					class="flex size-7 shrink-0 cursor-pointer items-center justify-center data-[empty=true]:invisible"
					aria-label={t('Borrar', 'Clear')}
				>
					<X class="size-3.5" />
				</SearchField.Clear>
			</SearchField.Root>
			<Button.Root class="k-btn" onclick={() => (options = true)}>
				{t('Opciones', 'Options')}
			</Button.Root>
		</div>
		<Sheet open={options} onclose={() => (options = false)} title={t('Opciones', 'Options')}>
			<div class="flex flex-col items-start gap-3">
				{@render choices()}
				{@render actions()}
			</div>
		</Sheet>
	{:else}
		<div class="k-bar">
			<SearchField.Root bind:value={search} class="k-box w-full max-w-64">
				<Search class="text-muted-foreground size-3.5 shrink-0" />
				<SearchField.Input
					class="k-bare"
					aria-label={t('Buscar en todas las columnas', 'Search all the columns')}
					placeholder={t('Buscar en todo', 'Search everything')}
				/>
				<SearchField.Clear
					class="flex size-7 shrink-0 cursor-pointer items-center justify-center data-[empty=true]:invisible"
					aria-label={t('Borrar', 'Clear')}
				>
					<X class="size-3.5" />
				</SearchField.Clear>
			</SearchField.Root>
			{@render choices()}
		</div>
		<div class="k-bar">
			{@render actions()}
			<p class="k-note m-0">
				{t(
					'Ciudad → Filtrar: árbol por país, «Solo estos» y «Agregar estos».',
					'City → Filter: a tree by country, “Only these” and “Add these”.'
				)}
			</p>
		</div>
	{/if}

	<div class="flex min-w-0 flex-col">
		<Grid
			{grid}
			{columns}
			aria-label={t('Pedidos', 'Orders')}
			class="demo-grid"
			style="height: min(31rem, 70dvh)"
			rowHeight={rowHeight()}
			defaultPageSize={50}
			filterDisplay={display}
			filterApply={apply}
			quickFilter={search}
			bind:filter
			bind:sortDescriptors={sorts}
			onFilterChange={(next) => log.add(`onFilterChange: ${JSON.stringify(next)}`)}
			onSortDescriptorsChange={(next) =>
				log.add(`sort: ${next.map((key) => `${key.column} ${key.direction}`).join(', ') || '—'}`)}
		/>
		<GridStatusBar {grid} />
		<GridPagination {grid} pageSizes={[25, 50, 100]} />
	</div>
	<div>
		<p class="k-sheet-label mt-0 mb-1">{t('El filtro, como datos', 'The filter, as data')}</p>
		{#if filter}
			<pre class="k-code">{JSON.stringify(filter)}</pre>
		{:else}
			<p class="k-note m-0">{t('Sin filtro', 'No filter')}</p>
		{/if}
	</div>
</Section>

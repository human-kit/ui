<script lang="ts">
	import { Button } from '@human-kit/ui';
	import { columnPinsFor, defineColumns, Grid, gridFor } from '@human-kit/ui/grid';
	import { columnMoving } from '@human-kit/ui/grid/column-move';
	import { defineState, parseFilter } from '@human-kit/ui/grid/data';
	import { filtering } from '@human-kit/ui/grid/filter';
	import { grouping, GroupPanel } from '@human-kit/ui/grid/group';
	import { menus } from '@human-kit/ui/grid/menu';
	import { multiSort } from '@human-kit/ui/grid/sort';
	import { categoryName, makeOrders, money, statusName, whole } from '../lib/data';
	import Section from '../lib/Section.svelte';
	import { createLog, rowHeight, t } from '../lib/ui.svelte';

	const KEY = 'hk-kitchen-layout';
	const log = createLog();
	const orders = makeOrders(300);
	const grid = gridFor(orders, { menus, filtering, grouping, columnMoving, sorting: multiSort });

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
				width: '1fr',
				minWidth: 210,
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
				accessorKey: 'category',
				header: t('Rubro', 'Category'),
				defaultWidth: 130,
				resizable: true,
				sortable: true,
				filter: 'set',
				format: (value) => categoryName(value)
			},
			{
				accessorKey: 'units',
				header: t('Unidades', 'Units'),
				align: 'right',
				defaultWidth: 120,
				resizable: true,
				sortable: true,
				aggregate: 'sum',
				format: (value) => whole(value)
			},
			{
				accessorKey: 'total',
				header: 'Total',
				align: 'right',
				defaultWidth: 150,
				resizable: true,
				sortable: true,
				aggregate: 'sum',
				format: (value) => money(value)
			},
			{
				accessorKey: 'status',
				header: t('Estado', 'Status'),
				defaultWidth: 130,
				resizable: true,
				filter: 'set',
				format: (value) => statusName(value)
			}
		])
	);
	const layout = defineState(
		[
			{ accessorKey: 'id' },
			{ accessorKey: 'customer' },
			{ accessorKey: 'country' },
			{ accessorKey: 'category' },
			{ accessorKey: 'units' },
			{ accessorKey: 'total' },
			{ accessorKey: 'status' }
		],
		{ filter: (input) => parseFilter(orders, input) }
	);

	const stored = () => {
		try {
			return localStorage.getItem(KEY);
		} catch {
			return null;
		}
	};
	let saved = $state(stored());
	const first = layout.parse(saved).values;

	let order = $state.raw(first.order);
	let widths = $state.raw(first.widths);
	let hidden = $state.raw(first.hidden);
	let sort = $state.raw(first.sort);
	let filter = $state.raw(first.filter ?? undefined);
	let groups = $state.raw(first.groups);
	let expanded = $state.raw(first.expanded);
	let pins = $state.raw(columnPinsFor(() => orders));

	const sides = (list: typeof first.pinned) => {
		const result = columnPinsFor(() => orders);
		for (const id of list.left) result[id] = 'left';
		for (const id of list.right) result[id] = 'right';
		return result;
	};
	pins = sides(first.pinned);

	const restore = (text: string | null) => {
		const { values } = layout.parse(text);
		order = values.order;
		widths = values.widths;
		hidden = values.hidden;
		pins = sides(values.pinned);
		sort = values.sort;
		filter = values.filter ?? undefined;
		groups = values.groups;
		expanded = values.expanded;
	};
	const save = () => {
		saved = JSON.stringify(
			layout.save({
				order,
				widths,
				hidden,
				pinned: {
					left: order.filter((id) => pins[id] === 'left'),
					right: order.filter((id) => pins[id] === 'right')
				},
				sort,
				filter,
				groups,
				expanded
			})
		);
		try {
			localStorage.setItem(KEY, saved);
		} catch {
			log.add(
				t(
					'El navegador no deja guardar: queda en memoria.',
					'The browser refuses to store: kept in memory.'
				)
			);
		}
		log.add(t('Guardado', 'Saved'));
	};
</script>

<Section id="state" {log}>
	<div class="k-bar">
		<div class="flex flex-wrap gap-1">
			<Button.Root class="k-btn k-btn-primary" onclick={save}>{t('Guardar', 'Save')}</Button.Root>
			<Button.Root
				class="k-btn"
				disabled={!saved}
				focusableWhenDisabled
				onclick={() => {
					restore(saved);
					log.add(t('Restaurado', 'Restored'));
				}}
			>
				{t('Restaurar', 'Restore')}
			</Button.Root>
			<Button.Root
				class="k-btn"
				onclick={() => {
					restore(null);
					log.add(t('Reiniciado', 'Reset'));
				}}
			>
				{t('Reiniciar', 'Reset')}
			</Button.Root>
		</div>
	</div>

	<div class="flex min-w-0 flex-col">
		<GroupPanel {grid} />
		<Grid
			{grid}
			{columns}
			aria-label={t('Pedidos', 'Orders')}
			class="demo-grid"
			style="height: min(30rem, 70dvh)"
			rowHeight={rowHeight()}
			bind:columnOrder={order}
			bind:columnWidths={widths}
			bind:hiddenColumns={hidden}
			bind:columnPins={pins}
			bind:sortDescriptors={sort}
			bind:filter
			bind:groupBy={groups}
			bind:expanded
		/>
	</div>
	<div>
		<p class="k-sheet-label mt-0 mb-1">{t('Lo guardado (JSON)', 'What is saved (JSON)')}</p>
		{#if saved}
			<pre class="k-code">{JSON.stringify(JSON.parse(saved))}</pre>
		{:else}
			<p class="k-note m-0">{t('Todavía no guardaste nada', 'Nothing saved yet')}</p>
		{/if}
	</div>
</Section>

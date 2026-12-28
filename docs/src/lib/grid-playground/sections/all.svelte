<script lang="ts">
	import { sparklineCell } from '@human-kit/ui/chart/sparkline';
	import { cellNotesFor, chartFor, defineColumns, Grid, gridFor } from '@human-kit/ui/grid';
	import { calculating } from '@human-kit/ui/grid/calculated';
	import { charting } from '@human-kit/ui/grid/chart';
	import { columnMoving } from '@human-kit/ui/grid/column-move';
	import { duplicating } from '@human-kit/ui/grid/duplicate';
	import { applyEdits, editing } from '@human-kit/ui/grid/edit';
	import { exporting } from '@human-kit/ui/grid/export';
	import { filtering } from '@human-kit/ui/grid/filter';
	import { finding } from '@human-kit/ui/grid/find';
	import { grouping, GroupPanel } from '@human-kit/ui/grid/group';
	import { groupEditing } from '@human-kit/ui/grid/group-edit';
	import { headerGroups } from '@human-kit/ui/grid/header-groups';
	import { menus } from '@human-kit/ui/grid/menu';
	import { cellNotes } from '@human-kit/ui/grid/notes';
	import { printing } from '@human-kit/ui/grid/print';
	import { ranges } from '@human-kit/ui/grid/range';
	import { renaming } from '@human-kit/ui/grid/rename';
	import { rowNumbers } from '@human-kit/ui/grid/row-numbers';
	import { showingValues } from '@human-kit/ui/grid/show-as';
	import { GridSideBar } from '@human-kit/ui/grid/side-bar';
	import { multiSort } from '@human-kit/ui/grid/sort';
	import { GridStatusBar } from '@human-kit/ui/grid/status-bar';
	import { GridToolbar } from '@human-kit/ui/grid/toolbar';
	import { cellTooltips } from '@human-kit/ui/grid/tooltip';
	import {
		categoryName,
		makeOrders,
		money,
		percent,
		priorities,
		priorityName,
		retotal,
		shortDate,
		statuses,
		statusName,
		whole
	} from '../lib/data';
	import Section from '../lib/Section.svelte';
	import { createLog, narrow, rowHeight, t } from '../lib/ui.svelte';

	const log = createLog();
	let orders = $state.raw(makeOrders());
	const grid = gridFor(() => orders, {
		menus,
		filtering,
		sorting: multiSort,
		grouping,
		editing,
		groupEditing,
		ranges,
		finding,
		renaming,
		duplicating,
		calculating,
		showingValues,
		columnMoving,
		headerGroups,
		notes: cellNotes,
		tooltips: cellTooltips,
		exporting,
		printing,
		charting
	});

	let notes = $state.raw(cellNotesFor(() => orders));
	notes = [
		{ row: 1001, column: 'customer', text: 'Cliente desde 2019. Paga a 30 días.' },
		{ row: 1004, column: 'total', text: 'Precio acordado por volumen.' }
	];
	let chart = $state.raw(
		chartFor(() => orders, { type: 'bar', category: 'country', series: ['total'] })
	);

	let columns = $derived(
		defineColumns(
			() => orders,
			[
				{ id: 'select', kind: 'selection', width: 44, pin: 'left' },
				// A phone has no room for two pinned columns.
				rowNumbers({ pin: narrow.current ? false : 'left' }),
				{
					accessorKey: 'id',
					header: t('Pedido', 'Order'),
					defaultWidth: 110,
					resizable: true,
					pin: narrow.current ? undefined : 'left',
					sortable: true
				},
				{
					accessorKey: 'customer',
					header: t('Cliente', 'Customer'),
					rowHeader: true,
					defaultWidth: 190,
					resizable: true,
					sortable: true,
					rename: true,
					edit: { required: true }
				},
				{
					accessorKey: 'country',
					header: t('País', 'Country'),
					defaultWidth: 130,
					resizable: true,
					sortable: true,
					filter: 'set',
					groupEdit: 'rename',
					edit: true
				},
				{
					accessorKey: 'city',
					header: t('Ciudad', 'City'),
					defaultWidth: 130,
					resizable: true,
					sortable: true
				},
				{
					accessorKey: 'product',
					header: t('Producto', 'Product'),
					defaultWidth: 200,
					resizable: true,
					sortable: true,
					filter: 'set'
				},
				{
					accessorKey: 'category',
					header: t('Rubro', 'Category'),
					defaultWidth: 120,
					resizable: true,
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
					format: (value) => whole(value),
					edit: { min: 1 }
				},
				{
					accessorKey: 'price',
					header: t('Precio', 'Price'),
					align: 'right',
					defaultWidth: 110,
					resizable: true,
					format: (value) => money(value),
					edit: { min: 0 }
				},
				{
					accessorKey: 'discount',
					header: t('Desc.', 'Disc.'),
					align: 'right',
					defaultWidth: 90,
					resizable: true,
					format: (value) => percent(value),
					edit: { min: 0, max: 30 }
				},
				{
					accessorKey: 'total',
					header: 'Total',
					align: 'right',
					defaultWidth: 140,
					resizable: true,
					sortable: true,
					aggregate: 'sum',
					groupEdit: 'proportional',
					format: (value) => money(value),
					edit: { min: 0 }
				},
				{
					accessorKey: 'date',
					header: t('Fecha', 'Date'),
					defaultWidth: 130,
					resizable: true,
					sortable: true,
					filter: 'date',
					format: (value) => shortDate(value),
					edit: { type: 'date' }
				},
				{
					accessorKey: 'status',
					header: t('Estado', 'Status'),
					defaultWidth: 130,
					resizable: true,
					filter: 'set',
					format: (value) => statusName(value),
					edit: { options: statuses.map((value) => ({ value, label: statusName(value) })) }
				},
				{
					accessorKey: 'priority',
					header: t('Prioridad', 'Priority'),
					defaultWidth: 120,
					resizable: true,
					filter: 'set',
					format: (value) => priorityName(value),
					edit: { options: priorities.map((value) => ({ value, label: priorityName(value) })) }
				},
				{
					accessorKey: 'seller',
					header: t('Vende', 'Seller'),
					defaultWidth: 150,
					resizable: true,
					filter: 'set'
				},
				{
					accessorKey: 'paid',
					header: t('Cobrado', 'Paid'),
					defaultWidth: 100,
					resizable: true,
					edit: true
				},
				{
					accessorKey: 'trend',
					header: t('Últimos 8 meses', 'Last 8 months'),
					defaultWidth: 150,
					resizable: true,
					cell: sparklineCell({ type: 'column' })
				}
			]
		)
	);
</script>

<Section id="all" {log}>
	<div class="flex min-w-0 flex-col">
		<GridToolbar {grid} />
		<GroupPanel {grid} />
		<GridSideBar {grid}>
			<Grid
				{grid}
				{columns}
				aria-label={t('Pedidos', 'Orders')}
				class="demo-grid"
				style="height: min(36rem, calc(100dvh - 12rem))"
				rowHeight={rowHeight()}
				selectionMode="multiple"
				columnGroups={[
					{ id: 'place', header: t('Destino', 'Destination'), columns: ['country', 'city'] },
					{
						id: 'sale',
						header: t('Venta', 'Sale'),
						columns: [
							'product',
							{ column: 'category', show: 'open' },
							'units',
							{ column: 'price', show: 'open' },
							{ column: 'discount', show: 'open' },
							'total'
						]
					}
				]}
				bind:chart
				bind:cellNotes={notes}
				groupTotals="bottom"
				grandTotal="bottom"
				pinGrandTotal
				onEdit={(edits) => {
					orders = retotal(applyEdits(orders, edits), edits);
					log.add(
						`onEdit: ${edits.map((edit) => `${edit.key} ${JSON.stringify(edit.changes)}`).join(' · ')}`
					);
				}}
				onSelectionChange={(keys) => log.add(`onSelectionChange: ${keys.size}`)}
				onSortChange={(sort) => log.add(`onSortChange: ${sort?.column ?? '—'}`)}
				onFilterChange={(filter) => log.add(`onFilterChange: ${JSON.stringify(filter)}`)}
				onGroupByChange={(ids) => log.add(`onGroupByChange: ${ids.join(', ') || '—'}`)}
			/>
		</GridSideBar>
		<GridStatusBar {grid} />
	</div>
</Section>

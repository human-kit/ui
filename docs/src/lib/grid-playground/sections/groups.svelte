<script lang="ts">
	import { Button } from '@human-kit/ui';
	import { applyEdits, editing } from '@human-kit/ui/grid/edit';
	import { expansionFor, defineColumns, Grid, gridFor, groupsFor } from '@human-kit/ui/grid';
	import { finding } from '@human-kit/ui/grid/find';
	import { grouping, GroupPanel } from '@human-kit/ui/grid/group';
	import { groupEditing } from '@human-kit/ui/grid/group-edit';
	import { menus } from '@human-kit/ui/grid/menu';
	import { showingValues } from '@human-kit/ui/grid/show-as';
	import { GridToolbar } from '@human-kit/ui/grid/toolbar';
	import { categoryName, makeOrders, money, retotal, statusName, whole } from '../lib/data';
	import Section from '../lib/Section.svelte';
	import Seg from '../lib/Seg.svelte';
	import Sw from '../lib/Sw.svelte';
	import { createLog, rowHeight, t } from '../lib/ui.svelte';

	const log = createLog();
	let orders = $state.raw(makeOrders(600));
	const grid = gridFor(() => orders, {
		grouping,
		editing,
		groupEditing,
		showingValues,
		menus,
		finding
	});

	let groupBy = $state.raw(groupsFor(orders, ['country', 'category']));
	let expanded = $state.raw(expansionFor());
	let display = $state<'column' | 'columns' | 'rows'>('column');
	let totals = $state(true);
	let grand = $state(true);
	let sticky = $state(true);

	let columns = $derived(
		defineColumns(
			() => orders,
			[
				{
					accessorKey: 'country',
					header: t('País', 'Country'),
					defaultWidth: 150,
					resizable: true,
					groupEdit: 'rename',
					edit: true
				},
				{
					accessorKey: 'category',
					header: t('Rubro', 'Category'),
					defaultWidth: 140,
					resizable: true,
					format: (value) => categoryName(value)
				},
				{
					accessorKey: 'status',
					header: t('Estado', 'Status'),
					defaultWidth: 140,
					resizable: true,
					format: (value) => statusName(value)
				},
				{
					accessorKey: 'customer',
					header: t('Cliente', 'Customer'),
					defaultWidth: 200,
					resizable: true
				},
				{
					accessorKey: 'units',
					header: t('Unidades', 'Units'),
					align: 'right',
					defaultWidth: 130,
					resizable: true,
					aggregate: 'sum',
					groupEdit: 'equal',
					format: (value) => whole(value),
					edit: { min: 0 }
				},
				{
					accessorKey: 'total',
					header: 'Total',
					align: 'right',
					defaultWidth: 160,
					resizable: true,
					aggregate: 'sum',
					groupEdit: 'proportional',
					format: (value) => money(value),
					edit: { min: 0 }
				},
				{
					id: 'share',
					header: t('Parte', 'Share'),
					align: 'right',
					width: 140,
					accessor: (order) => order.total,
					aggregate: 'sum',
					showAs: { as: 'percentOfTotal' }
				}
			]
		)
	);
</script>

<Section id="groups" {log}>
	<div class="k-bar">
		<Seg
			label={t('Vista', 'View')}
			value={display}
			options={[
				{ id: 'column', name: t('Una columna', 'One column') },
				{ id: 'columns', name: t('Varias', 'Many') },
				{ id: 'rows', name: t('Filas', 'Rows') }
			]}
			onchange={(next) => (display = next)}
		/>
		<Sw
			label={t('Subtotales', 'Subtotals')}
			checked={totals}
			onchange={(next) => (totals = next)}
		/>
		<Sw
			label={t('Total general', 'Grand total')}
			checked={grand}
			onchange={(next) => (grand = next)}
		/>
		<Sw
			label={t('Grupos fijos', 'Sticky groups')}
			checked={sticky}
			onchange={(next) => (sticky = next)}
		/>
		<div class="flex gap-1">
			<Button.Root class="k-btn" onclick={() => grid.expansion.expandAll()}>
				{t('Abrir todo', 'Expand all')}
			</Button.Root>
			<Button.Root class="k-btn" onclick={() => grid.expansion.collapseAll()}>
				{t('Cerrar todo', 'Collapse all')}
			</Button.Root>
		</div>
	</div>

	<div class="flex min-w-0 flex-col">
		<GridToolbar {grid} items={['find']} />
		<GroupPanel {grid} />
		<Grid
			{grid}
			{columns}
			aria-label={t('Pedidos agrupados', 'Grouped orders')}
			class="demo-grid"
			style="height: min(33rem, 70dvh)"
			rowHeight={rowHeight()}
			groupDisplay={display}
			groupTotals={totals ? 'bottom' : 'none'}
			grandTotal={grand ? 'bottom' : 'none'}
			pinGrandTotal
			stickyGroups={sticky}
			bind:groupBy
			bind:expanded
			onEdit={(edits) => {
				orders = retotal(applyEdits(orders, edits), edits);
				log.add(`onEdit: ${edits.length} ${t('filas', 'rows')}`);
			}}
			onGroupByChange={(ids) => log.add(`onGroupByChange: ${ids.join(', ') || '—'}`)}
			onExpandedChange={(state) => log.add(`onExpandedChange: ${JSON.stringify(state)}`)}
		/>
	</div>
</Section>

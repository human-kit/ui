<script lang="ts">
	import { Button } from '@human-kit/ui';
	import { chartFor, defineColumns, Grid, gridFor, pivotFor } from '@human-kit/ui/grid';
	import { charting, GridChart } from '@human-kit/ui/grid/chart';
	import { exporting } from '@human-kit/ui/grid/export';
	import { pivoting, PivotPanel } from '@human-kit/ui/grid/pivot';
	import { categoryName, makeOrders, money, shortDate, statusName, whole } from '../lib/data';
	import Section from '../lib/Section.svelte';
	import Sheet from '../lib/Sheet.svelte';
	import { createLog, narrow, rowHeight, t } from '../lib/ui.svelte';

	const log = createLog();
	const orders = makeOrders(2000);

	let columns = $derived(
		defineColumns(orders, [
			{ accessorKey: 'country', header: t('País', 'Country'), defaultWidth: 150, resizable: true },
			{
				accessorKey: 'category',
				header: t('Rubro', 'Category'),
				defaultWidth: 140,
				resizable: true,
				format: (value) => categoryName(value)
			},
			{
				accessorKey: 'product',
				header: t('Producto', 'Product'),
				defaultWidth: 210,
				resizable: true
			},
			{ accessorKey: 'seller', header: t('Vende', 'Seller'), defaultWidth: 150, resizable: true },
			{ accessorKey: 'customer', header: t('Cliente', 'Customer'), defaultWidth: 170 },
			{ accessorKey: 'city', header: t('Ciudad', 'City'), defaultWidth: 130 },
			{ accessorKey: 'priority', header: t('Prioridad', 'Priority'), defaultWidth: 120 },
			{ accessorKey: 'price', header: t('Precio', 'Price'), align: 'right', defaultWidth: 110 },
			{
				accessorKey: 'discount',
				header: t('Descuento', 'Discount'),
				align: 'right',
				defaultWidth: 110
			},
			{ accessorKey: 'paid', header: t('Cobrado', 'Paid'), defaultWidth: 110 },
			{ accessorKey: 'rating', header: t('Puntaje', 'Score'), align: 'right', defaultWidth: 110 },
			{ accessorKey: 'urgent', header: t('Urgente', 'Urgent'), defaultWidth: 110 },
			{ accessorKey: 'notes', header: t('Notas', 'Notes'), defaultWidth: 200 },
			{
				accessorKey: 'status',
				header: t('Estado', 'Status'),
				defaultWidth: 130,
				resizable: true,
				format: (value) => statusName(value)
			},
			{
				accessorKey: 'date',
				header: t('Fecha', 'Date'),
				defaultWidth: 130,
				resizable: true,
				format: (value) => shortDate(value)
			},
			{
				accessorKey: 'units',
				header: t('Unidades', 'Units'),
				align: 'right',
				defaultWidth: 120,
				resizable: true,
				format: (value) => whole(value)
			},
			{
				accessorKey: 'total',
				header: 'Total',
				align: 'right',
				defaultWidth: 104,
				resizable: true,
				format: (value) => money(value)
			}
		])
	);

	const grid = gridFor(orders, { pivoting, charting, exporting });
	let pivot = $state.raw(
		pivotFor(orders, {
			rows: ['country', 'category'],
			columns: [{ field: 'date', by: 'quarter' }],
			values: [{ field: 'total', fn: 'sum' }]
		})
	);
	let chart = $state.raw(chartFor(orders, { type: 'bar', source: 'pivot' }));
	let sheet = $state(false);
</script>

<Section id="pivot" {log}>
	<div class="k-bar">
		{#if narrow.current}
			<Button.Root class="k-btn" onclick={() => (sheet = true)}>
				{t('Campos del pivot', 'Pivot fields')}
			</Button.Root>
		{/if}
		<Button.Root class="k-btn" onclick={() => grid.pivot.grid?.exports.xlsx()}>
			{t('Exportar el pivot a Excel', 'Export the pivot to Excel')}
		</Button.Root>
	</div>

	<div class="flex min-w-0 items-stretch gap-3">
		<div class="min-w-0 flex-1">
			<Grid
				{grid}
				{columns}
				aria-label={t('Ventas', 'Sales')}
				class="demo-grid"
				style="height: 30rem"
				rowHeight={rowHeight()}
				bind:pivot
				bind:chart
				onPivotChange={(next) => log.add(`onPivotChange: ${JSON.stringify(next)}`)}
			/>
		</div>
		{#if !narrow.current}
			<PivotPanel {grid} class="h-[30rem] w-60! shrink-0 overflow-auto" />
		{/if}
	</div>
	<div class="mt-4 min-w-0">
		<GridChart {grid} height={300} />
	</div>
	{#if narrow.current}
		<Sheet
			open={sheet}
			onclose={() => (sheet = false)}
			title={t('Campos del pivot', 'Pivot fields')}
		>
			<PivotPanel {grid} class="h-auto! w-full! border-0! p-0!" />
		</Sheet>
	{/if}
</Section>

<script lang="ts">
	import { Button, Input } from '@human-kit/ui';
	import { cellNotesFor, defineColumns, Grid, gridFor, keySet } from '@human-kit/ui/grid';
	import { calculatedColumnsFor, calculating } from '@human-kit/ui/grid/calculated';
	import { exporting } from '@human-kit/ui/grid/export';
	import { GridImport } from '@human-kit/ui/grid/import';
	import { cellNotes } from '@human-kit/ui/grid/notes';
	import { printing } from '@human-kit/ui/grid/print';
	import { makeOrders, money, shortDate, statusName, whole } from '../lib/data';
	import Section from '../lib/Section.svelte';
	import Sw from '../lib/Sw.svelte';
	import { narrow, createLog, locale, rowHeight, t } from '../lib/ui.svelte';

	const log = createLog();
	let orders = $state.raw(makeOrders(120));
	const grid = gridFor(() => orders, {
		exporting,
		printing,
		calculating,
		notes: cellNotes
	});
	let notes = $state.raw(cellNotesFor(() => orders));
	notes = [
		{ row: 1001, column: 'customer', text: 'Paga a 30 días.' },
		{ row: 1003, column: 'total', text: 'Precio con descuento por volumen.' }
	];

	let onlySelected = $state(false);
	let title = $state('Pedidos 2026');
	let selected = $state.raw(keySet());

	let columns = $derived(
		defineColumns(
			() => orders,
			[
				{ id: 'select', kind: 'selection', width: 44 },
				{ accessorKey: 'id', header: t('Pedido', 'Order'), defaultWidth: 100, resizable: true },
				{
					accessorKey: 'customer',
					header: t('Cliente', 'Customer'),
					width: narrow.current ? 170 : 210,
					rowHeader: true
				},
				{
					accessorKey: 'product',
					header: t('Producto', 'Product'),
					defaultWidth: 210,
					resizable: true
				},
				{
					accessorKey: 'date',
					header: t('Fecha', 'Date'),
					defaultWidth: 130,
					resizable: true,
					format: (value) => shortDate(value),
					edit: { type: 'date' }
				},
				{
					accessorKey: 'units',
					header: t('Unidades', 'Units'),
					align: 'right',
					defaultWidth: 110,
					resizable: true,
					format: (value) => whole(value),
					edit: { min: 1 }
				},
				{
					accessorKey: 'total',
					header: 'Total',
					align: 'right',
					defaultWidth: 150,
					resizable: true,
					format: (value) => money(value)
				},
				{
					accessorKey: 'status',
					header: t('Estado', 'Status'),
					defaultWidth: 130,
					resizable: true,
					format: (value) => statusName(value)
				}
			]
		)
	);

	/** A square of one color, as the bytes of a PNG. */
	const picture = async (color: string) => {
		const canvas = document.createElement('canvas');
		canvas.width = canvas.height = 32;
		const paint = canvas.getContext('2d')!;
		paint.fillStyle = color;
		paint.fillRect(0, 0, 32, 32);
		const blob = await new Promise<Blob>((done) => canvas.toBlob((made) => done(made!)));
		return new Uint8Array(await blob.arrayBuffer());
	};
	/** Formulas, notes, links, pictures, the page and the protection of the sheet. */
	const full = async () => {
		const [paid, open] = await Promise.all([picture('#16a34a'), picture('#d97706')]);
		const file = await grid.exports.xlsx({
			rows: onlySelected ? 'selected' : 'all',
			title,
			fileName: 'pedidos-completo',
			formulas: true,
			notes: true,
			page: { size: 'a4', orientation: 'landscape', fitToWidth: true, repeatHeaders: true },
			protect: { editable: ['units'] },
			cell: (cell) => {
				if (cell.kind !== 'row') return;
				if (cell.id === 'customer')
					return { link: `https://example.com/clientes/${cell.row.id}`, text: cell.row.customer };
				if (cell.id === 'status')
					return {
						image: cell.row.status === 'pendiente' ? open : paid,
						height: 14,
						text: statusName(cell.row.status)
					};
			}
		});
		log.add(file ? `xlsx: ${whole(file.size)} bytes` : `xlsx: ${t('cancelado', 'cancelled')}`);
	};

	const save = async (kind: 'csv' | 'xlsx' | 'pdf') => {
		const file = await grid.exports[kind]({
			rows: onlySelected ? 'selected' : 'all',
			title,
			fileName: 'pedidos'
		});
		log.add(
			file ? `${kind}: ${whole(file.size)} bytes` : `${kind}: ${t('cancelado', 'cancelled')}`
		);
	};
</script>

<Section id="files" {log}>
	<div class="k-bar">
		<label class="k-field">
			<span class="k-label">{t('Título', 'Title')}</span>
			<Input bind:value={title} class="k-input w-44" />
		</label>
		<Sw
			label={t('Solo elegidas', 'Only selected')}
			checked={onlySelected}
			onchange={(next) => (onlySelected = next)}
		/>
	</div>
	<div class="k-bar">
		<div class="flex flex-wrap gap-1">
			<Button.Root class="k-btn" onclick={() => save('xlsx')}>Excel</Button.Root>
			<Button.Root class="k-btn" onclick={full}>{t('Excel completo', 'Full Excel')}</Button.Root>
			<Button.Root class="k-btn" onclick={() => save('csv')}>CSV</Button.Root>
			<Button.Root class="k-btn" onclick={() => save('pdf')}>PDF</Button.Root>
			<Button.Root class="k-btn" onclick={() => grid.print()}>{t('Imprimir', 'Print')}</Button.Root>
		</div>
		<GridImport
			items={orders}
			{columns}
			locale={locale()}
			required={['customer']}
			class="k-import"
			onImport={({ rows, errors }) => {
				const last = Math.max(0, ...orders.map((order) => order.id));
				const base = makeOrders(1)[0];
				orders = [
					...rows.map((row, i) => ({
						...base,
						product: '',
						date: '2026-12-01',
						units: 1,
						total: 0,
						...row,
						id: last + i + 1
					})),
					...orders
				];
				log.add(
					`onImport: ${rows.length} ${t('filas', 'rows')}, ${errors.length} ${t('errores', 'errors')}`
				);
			}}
		>
			{t('Importar…', 'Import…')}
		</GridImport>
	</div>

	<Grid
		{grid}
		{columns}
		aria-label={t('Pedidos', 'Orders')}
		class="demo-grid"
		style="height: min(30rem, 70dvh)"
		rowHeight={rowHeight()}
		selectionMode="multiple"
		bind:selectedKeys={selected}
		bind:cellNotes={notes}
		defaultCalculatedColumns={calculatedColumnsFor(columns, [
			{ id: 'calc:vat', header: 'IVA', expression: '[total] * 0.21', format: 'integer' }
		])}
	/>
</Section>

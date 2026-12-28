<script lang="ts">
	import { Button } from '@human-kit/ui';
	import { defineColumns, Grid, gridFor, keySet } from '@human-kit/ui/grid';
	import { makeOrders, money, shortDate, statusName } from '../lib/data';
	import Section from '../lib/Section.svelte';
	import Seg from '../lib/Seg.svelte';
	import Sw from '../lib/Sw.svelte';
	import { createLog, rowHeight, t } from '../lib/ui.svelte';

	const log = createLog();
	let orders = $state.raw(makeOrders(60));
	let next = 5000;
	const grid = gridFor(() => orders);

	let navigation = $state<'grid' | 'row' | 'none'>('grid');
	let selection = $state<'multiple' | 'single' | 'none'>('multiple');
	let behavior = $state<'toggle' | 'replace' | 'checkbox'>('toggle');
	let one = $state(false);
	let fit = $state(false);
	let height = $state<'normal' | 'low' | 'tall' | 'auto'>('normal');
	let selected = $state.raw(keySet());

	const heights = $derived({
		normal: rowHeight(),
		low: 24,
		tall: 56,
		auto: 'auto'
	} as const);

	let columns = $derived(
		defineColumns(
			() => orders,
			[
				{ id: 'select', kind: 'selection', width: 44 },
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
					rowHeader: true,
					sortable: true,
					defaultWidth: 200,
					resizable: true
				},
				{
					accessorKey: 'product',
					header: t('Producto', 'Product'),
					sortable: true,
					defaultWidth: 200,
					resizable: true
				},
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
					sortable: true,
					defaultWidth: 130,
					resizable: true,
					format: (value) => shortDate(value)
				},
				{
					accessorKey: 'total',
					header: 'Total',
					align: 'right',
					sortable: true,
					width: '1fr',
					minWidth: 140,
					format: (value) => money(value)
				}
			]
		)
	);
</script>

<Section id="behavior" {log}>
	<div class="k-bar k-wrap">
		<Seg
			label={t('Navegación', 'Navigation')}
			value={navigation}
			options={[
				{ id: 'grid', name: t('Por celda', 'By cell') },
				{ id: 'row', name: t('Por fila', 'By row') },
				{ id: 'none', name: t('Sin navegación', 'None') }
			]}
			onchange={(value) => (navigation = value)}
		/>
		<Seg
			label={t('Selección', 'Selection')}
			value={selection}
			options={[
				{ id: 'multiple', name: t('Varias', 'Many') },
				{ id: 'single', name: t('Una', 'One') },
				{ id: 'none', name: t('Ninguna', 'None') }
			]}
			onchange={(value) => (selection = value)}
		/>
		<Seg
			label={t('Un clic', 'A click')}
			value={behavior}
			options={[
				{ id: 'toggle', name: t('Suma', 'Adds') },
				{ id: 'replace', name: t('Reemplaza', 'Replaces') },
				{ id: 'checkbox', name: t('Sólo la casilla', 'Only the box') }
			]}
			onchange={(value) => (behavior = value)}
		/>
		<Seg
			label={t('Alto de fila', 'Row height')}
			value={height}
			options={[
				{ id: 'low', name: t('Bajo', 'Low') },
				{ id: 'normal', name: 'Normal' },
				{ id: 'tall', name: t('Alto', 'Tall') },
				{ id: 'auto', name: t('Automático', 'Automatic') }
			]}
			onchange={(value) => (height = value)}
		/>
		<Sw label={t('Siempre una', 'Always one')} checked={one} onchange={(value) => (one = value)} />
		<Sw label={t('Alto justo', 'Fit')} checked={fit} onchange={(value) => (fit = value)} />
	</div>
	<div class="k-bar">
		<div class="flex flex-wrap gap-1">
			<Button.Root
				class="k-btn"
				onclick={() => {
					orders = [{ ...makeOrders(1)[0], id: ++next }, ...orders];
				}}
			>
				{t('Agregar arriba', 'Add at the top')}
			</Button.Root>
			<Button.Root
				class="k-btn"
				disabled={!orders.length}
				onclick={() => (orders = orders.slice(1))}
			>
				{t('Borrar la primera', 'Remove the first')}
			</Button.Root>
			<Button.Root
				class="k-btn"
				disabled={!selected.size}
				focusableWhenDisabled
				onclick={() => {
					orders = orders.filter((order) => !selected.has(order.id));
					selected = keySet();
				}}
			>
				{t('Borrar elegidas', 'Remove selected')}
			</Button.Root>
			<Button.Root class="k-btn" onclick={() => (orders = makeOrders(orders.length > 8 ? 8 : 60))}>
				{orders.length > 8 ? t('Dejar 8', 'Keep 8') : t('Volver a 60', 'Back to 60')}
			</Button.Root>
		</div>
		<span class="k-note" role="status">
			{orders.length}
			{t('filas', 'rows')} · {selected.size}
			{t('elegidas', 'selected')}
		</span>
	</div>
	<Grid
		{grid}
		{columns}
		aria-label={t('Pedidos', 'Orders')}
		class="demo-grid"
		style={fit ? undefined : 'height: min(30rem, 70dvh)'}
		{fit}
		rowHeight={heights[height]}
		keyboardNavigation={navigation}
		selectionMode={selection}
		selectionBehavior={behavior}
		disallowEmptySelection={one}
		bind:selectedKeys={selected}
		onRowAction={(key) => log.add(`onRowAction: ${key}`)}
		onSelectionChange={(keys) =>
			log.add(`onSelectionChange: ${[...keys].slice(0, 8).join(', ') || '—'}`)}
	/>
</Section>

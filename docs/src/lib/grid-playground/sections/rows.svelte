<script lang="ts">
	import { defineColumns, Grid, gridFor } from '@human-kit/ui/grid';
	import { columnMoving } from '@human-kit/ui/grid/column-move';
	import { menus } from '@human-kit/ui/grid/menu';
	import { overlays } from '@human-kit/ui/grid/overlays';
	import { rowPinning } from '@human-kit/ui/grid/pin-rows';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { categoryName, makeOrders, money, shortDate, statusName, whole } from '../lib/data';
	import type { Order } from '../lib/data';
	import Section from '../lib/Section.svelte';
	import Seg from '../lib/Seg.svelte';
	import Sw from '../lib/Sw.svelte';
	import { createLog, narrow, rowHeight, t } from '../lib/ui.svelte';

	const log = createLog();
	type Title = { id: string; title: string; count: number };
	type Line = Order | Title;
	const isTitle = (line: Line): line is Title => 'title' in line;

	const orders = makeOrders(120).map((order, i) => ({
		...order,
		notes:
			i % 4 === 1
				? 'Entregar por la mañana, por la puerta de atrás. Si no hay nadie, llamar antes de dejar el pedido.'
				: order.notes
	}));
	const countries = [...new Set(orders.map((order) => order.country))].sort();
	const sum = (list: readonly Order[]): Order => ({
		...list[0],
		units: list.reduce((n, order) => n + order.units, 0),
		total: list.reduce((n, order) => n + order.total, 0)
	});

	let titles = $state(true);
	let auto = $state(false);
	let phase = $state<'ready' | 'first' | 'again' | 'error' | 'empty'>('ready');
	let closed = $state.raw<readonly string[]>([]);

	let lines = $derived.by((): Line[] => {
		if (phase === 'first' || phase === 'empty' || phase === 'error') return [];
		if (!titles) return orders;
		return countries.flatMap((country): Line[] => {
			const own = orders.filter((order) => order.country === country);
			return [
				{ id: country, title: country, count: own.length },
				...(closed.includes(country) ? [] : own)
			];
		});
	});
	const grid = gridFor(() => lines, { rowPinning, overlays, menus, columnMoving });

	const pinned = (id: number, customer: string, list: readonly Order[]): Order => ({
		...sum(list),
		id,
		customer,
		country: '',
		product: '',
		notes: ''
	});
	let top = $derived([
		{ ...orders[4], id: 1, customer: t('El más urgente', 'The most urgent one') }
	]);
	let bottom = $derived([
		pinned(
			2,
			t('Entregados', 'Delivered'),
			orders.filter((order) => order.status === 'entregado')
		),
		pinned(3, t('Todos', 'All'), orders)
	]);

	/** A row of totals has a customer and two numbers. The rest is of one order. */
	const isSum = (order: Order) => order.id === 2 || order.id === 3;

	const toggle = (country: string) => {
		closed = closed.includes(country)
			? closed.filter((name) => name !== country)
			: [...closed, country];
		log.add(`onSectionAction: ${country}`);
	};

	let columns = $derived(
		defineColumns(orders, [
			{ id: 'select', kind: 'selection', width: 44, pin: 'left' },
			{
				accessorKey: 'customer',
				header: t('Cliente', 'Customer'),
				rowHeader: true,
				width: narrow.current ? 150 : 190,
				pin: 'left'
			},
			{
				accessorKey: 'product',
				header: t('Producto', 'Product'),
				defaultWidth: 190,
				resizable: true
			},
			{ accessorKey: 'notes', header: t('Notas', 'Notes'), defaultWidth: 250, resizable: true },
			{
				accessorKey: 'category',
				header: t('Rubro', 'Category'),
				defaultWidth: 120,
				resizable: true,
				format: (value, order) => (isSum(order) ? '' : categoryName(value))
			},
			{
				accessorKey: 'status',
				header: t('Estado', 'Status'),
				defaultWidth: 120,
				resizable: true,
				format: (value, order) => (isSum(order) ? '' : statusName(value))
			},
			{
				accessorKey: 'date',
				header: t('Fecha', 'Date'),
				defaultWidth: 120,
				resizable: true,
				format: (value, order) => (isSum(order) ? '' : shortDate(value))
			},
			{
				accessorKey: 'units',
				header: t('Unidades', 'Units'),
				align: 'right',
				defaultWidth: 110,
				resizable: true,
				format: (value) => whole(value)
			},
			{
				accessorKey: 'total',
				header: 'Total',
				align: 'right',
				defaultWidth: 150,
				resizable: true,
				format: (value) => money(value)
			}
		])
	);
</script>

<Section id="rows" {log}>
	<div class="k-bar">
		<Seg
			label={t('Datos', 'Data')}
			value={phase}
			options={[
				{ id: 'ready', name: t('Listos', 'Ready') },
				{ id: 'first', name: t('Cargando', 'Loading') },
				{ id: 'again', name: t('Recargando', 'Reloading') },
				{ id: 'error', name: 'Error' },
				{ id: 'empty', name: t('Vacía', 'Empty') }
			]}
			onchange={(next) => (phase = next)}
		/>
		<Sw
			label={t('Títulos por país', 'Titles by country')}
			checked={titles}
			onchange={(next) => (titles = next)}
		/>
		<Sw
			label={t('Alto automático', 'Automatic height')}
			checked={auto}
			onchange={(next) => (auto = next)}
		/>
	</div>
	<Grid
		{grid}
		isSection={isTitle}
		{columns}
		aria-label={t('Pedidos por país', 'Orders by country')}
		class="demo-grid"
		style="height: min(34rem, 72dvh)"
		rowHeight={auto ? 'auto' : rowHeight()}
		estimatedRowHeight={rowHeight()}
		selectionMode="multiple"
		pinnedTopRows={top}
		pinnedBottomRows={bottom}
		isRowDisabled={(order) => order.status === 'anulado'}
		loading={phase === 'first' || phase === 'again'}
		loadError={phase === 'error'}
		onRetry={() => {
			log.add('onRetry');
			phase = 'first';
			setTimeout(() => (phase = 'ready'), 900);
		}}
		empty={t('Todavía no hay pedidos.', 'No orders yet.')}
		sectionText={(line) => line.title}
		sectionAttributes={(line) => ({ 'aria-expanded': !closed.includes(line.id) })}
		onSectionAction={(_, line) => toggle(line.id)}
		onSelectionChange={(keys) => log.add(`onSelectionChange: ${keys.size}`)}
	>
		{#snippet section({ row })}
			<span class="flex h-full items-center gap-2 px-3 font-semibold">
				<ChevronDown class="size-3.5 {closed.includes(row.id) ? '-rotate-90 rtl:rotate-90' : ''}" />
				{row.title}
				<span class="text-muted-foreground font-normal">{row.count}</span>
			</span>
		{/snippet}
	</Grid>
</Section>

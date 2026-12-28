<script lang="ts">
	import { Button, Meter } from '@human-kit/ui';
	import { sparklineCell } from '@human-kit/ui/chart/sparkline';
	import { defineColumns, Grid } from '@human-kit/ui/grid';
	import { rowSpanning } from '@human-kit/ui/grid/row-span';
	import { cellTooltips } from '@human-kit/ui/grid/tooltip';
	import Star from '@lucide/svelte/icons/star';
	import { customers, makeOrders, money, sellers, statusName } from '../lib/data';
	import Section from '../lib/Section.svelte';
	import { createLog, rowHeight, t } from '../lib/ui.svelte';

	const log = createLog();
	const orders = makeOrders(80).map((order, i) => ({
		...order,
		progress: (i * 23) % 101,
		balance: Array.from({ length: 10 }, (_, k) => ((i + k * 2 + (k >> 2)) % 3) - 1)
	}));
	const visits = customers
		.map((client, i) => ({
			id: i + 1,
			country: client.country,
			city: client.city,
			customer: client.customer,
			seller: sellers[i % sellers.length]
		}))
		.sort((a, b) => a.country.localeCompare(b.country));

	const initials = (name: string) =>
		name
			.split(' ')
			.map((word) => word[0])
			.slice(0, 2)
			.join('');

	let columns = $derived(
		defineColumns(orders, [
			{ accessorKey: 'seller', header: t('Vende', 'Seller'), defaultWidth: 140, resizable: true },
			{
				accessorKey: 'customer',
				header: t('Cliente', 'Customer'),
				defaultWidth: 145,
				resizable: true,
				rowHeader: true
			},
			{
				accessorKey: 'status',
				header: t('Estado', 'Status'),
				defaultWidth: 96,
				resizable: true,
				format: (value) => statusName(value)
			},
			{
				accessorKey: 'progress',
				header: t('Preparado', 'Packed'),
				defaultWidth: 104,
				resizable: true,
				// A cancelled order has nothing to show: one cell takes the six columns.
				colSpan: (order) => (order.status === 'anulado' ? 6 : 1)
			},
			{ accessorKey: 'rating', header: t('Puntaje', 'Score'), defaultWidth: 104, resizable: true },
			{
				accessorKey: 'trend',
				header: t('Columnas', 'Columns'),
				defaultWidth: 80,
				resizable: true,
				cell: sparklineCell({ type: 'column' })
			},
			{
				id: 'line',
				header: t('Línea', 'Line'),
				width: 80,
				accessor: (order) => order.trend,
				cell: sparklineCell({ type: 'line', markers: ['min', 'max'] })
			},
			{
				id: 'area',
				header: t('Área', 'Area'),
				width: 80,
				accessor: (order) => order.trend,
				cell: sparklineCell({ type: 'area' })
			},
			{
				accessorKey: 'balance',
				header: t('Gana / pierde', 'Win / loss'),
				defaultWidth: 112,
				resizable: true,
				cell: sparklineCell({ type: 'win-loss' })
			},
			{
				accessorKey: 'notes',
				header: t('Nota (cortada)', 'Note (cut)'),
				defaultWidth: 130,
				resizable: true
			},
			{ id: 'action', header: t('Acción', 'Action'), width: 100, accessor: (order) => order.id }
		])
	);
	let visitColumns = $derived(
		defineColumns(visits, [
			{
				accessorKey: 'country',
				header: t('País', 'Country'),
				defaultWidth: 150,
				resizable: true,
				rowSpan: true
			},
			{ accessorKey: 'city', header: t('Ciudad', 'City'), defaultWidth: 150, resizable: true },
			{
				accessorKey: 'customer',
				header: t('Cliente', 'Customer'),
				width: '1fr',
				minWidth: 200,
				rowHeader: true
			},
			{ accessorKey: 'seller', header: t('Vende', 'Seller'), defaultWidth: 180, resizable: true }
		])
	);
</script>

<Section id="cells" {log}>
	<Grid
		items={orders}
		{columns}
		aria-label={t('Celdas a medida', 'Custom cells')}
		class="demo-grid"
		style="height: min(31rem, 75dvh)"
		rowHeight={(order) => rowHeight() + (order.status === 'anulado' ? 22 : 4)}
		tooltips={cellTooltips}
	>
		{#snippet cell_seller({ value })}
			<span class="flex h-full min-w-0 items-center gap-2">
				<span
					class="bg-foreground text-background flex size-6 shrink-0 items-center justify-center rounded-full text-[0.625rem] font-semibold"
					aria-hidden="true"
				>
					{initials(value)}
				</span>
				<span class="truncate">{value}</span>
			</span>
		{/snippet}
		{#snippet cell_progress({ value, row })}
			{#if row.status === 'anulado'}
				<span
					class="text-muted-foreground flex h-full min-w-0 flex-col justify-center leading-tight"
				>
					<span class="truncate">{t('Pedido anulado', 'Cancelled order')}</span>
					<span class="truncate text-xs"
						>{t('No se prepara ni se factura.', 'It is not packed or billed.')}</span
					>
				</span>
			{:else}
				<Meter.Root
					{value}
					aria-label={t('Preparado', 'Packed')}
					class="flex h-full items-center gap-2"
				>
					<Meter.Track class="bg-border h-1.5 min-w-0 flex-1">
						<Meter.Indicator class="bg-foreground h-full" />
					</Meter.Track>
					<span class="w-9 shrink-0 text-end">{value}%</span>
				</Meter.Root>
			{/if}
		{/snippet}
		{#snippet cell_rating({ value })}
			<span class="flex h-full items-center gap-0.5">
				<span class="sr-only">{value} / 5</span>
				{#each { length: 5 } as _, index (index)}
					<Star
						aria-hidden="true"
						class="size-3.5 {index < value
							? 'fill-amber-400 text-amber-400'
							: 'text-neutral-300 dark:text-neutral-600'}"
					/>
				{/each}
			</span>
		{/snippet}
		{#snippet cell_action({ value })}
			<span class="flex h-full items-center">
				<Button.Root
					class="k-btn min-h-7 px-2 text-xs"
					onclick={() =>
						log.add(
							`${t('Abrir pedido', 'Open order')} ${value} · ${money(orders[value - 1001].total)}`
						)}
				>
					{t('Abrir', 'Open')}
				</Button.Root>
			</span>
		{/snippet}
	</Grid>

	<div class="min-w-0">
		<p class="k-sheet-label mt-0 mb-1">{t('Visitas de la semana', 'Visits of the week')}</p>
		<Grid
			items={visits}
			columns={visitColumns}
			{rowSpanning}
			aria-label={t('Visitas de la semana', 'Visits of the week')}
			class="demo-grid"
			rowHeight={rowHeight()}
		/>
	</div>
</Section>

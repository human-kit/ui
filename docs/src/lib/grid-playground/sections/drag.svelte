<script lang="ts">
	import { defineColumn, defineColumns, Grid } from '@human-kit/ui/grid';
	import { gridAlignment } from '@human-kit/ui/grid/align';
	import { rowDragGroup, rowDraggingWith, rowDragHandle } from '@human-kit/ui/grid/row-drag';
	import Trash from '@lucide/svelte/icons/trash-2';
	import { makeOrders, money, whole } from '../lib/data';
	import Section from '../lib/Section.svelte';
	import { createLog, locale, narrow, rowHeight, t } from '../lib/ui.svelte';

	const log = createLog();
	const all = makeOrders(16);
	let pending = $state.raw(all.slice(0, 8));
	let packing = $state.raw(all.slice(8, 14));
	let trash = $state(0);
	const board = rowDragGroup(() => pending);
	const together = gridAlignment();

	let columns = $derived(
		defineColumns(
			() => pending,
			[
				rowDragHandle(),
				{ accessorKey: 'id', header: t('Pedido', 'Order'), width: narrow.current ? 72 : 90 },
				{
					accessorKey: 'customer',
					header: t('Cliente', 'Customer'),
					width: '1fr',
					minWidth: narrow.current ? 120 : 170,
					rowHeader: true
				},
				{
					accessorKey: 'total',
					header: 'Total',
					align: 'right',
					width: narrow.current ? 100 : 120,
					format: (value) => money(value)
				}
			]
		)
	);

	const plan = (factor: number) =>
		['Córdoba', 'Montevideo', 'Santiago'].map((city, c) => ({
			id: city,
			city,
			months: Array.from({ length: 12 }, (_, m) =>
				Math.round((40 + ((c * 37 + m * 23) % 60)) * factor)
			)
		}));
	const sold = plan(1);
	const target = plan(1.15);
	let monthColumns = $derived(
		defineColumns(sold, [
			{
				accessorKey: 'city',
				header: t('Ciudad', 'City'),
				defaultWidth: 130,
				resizable: true,
				pin: 'left',
				rowHeader: true
			},
			...Array.from({ length: 12 }, (_, m) =>
				defineColumn(sold, {
					id: `m${m}`,
					header: new Intl.DateTimeFormat(locale(), { month: 'short' }).format(
						new Date(2026, m, 1)
					),
					align: 'right',
					defaultWidth: 100,
					resizable: true,
					accessor: (row) => row.months[m],
					format: (value) => whole(value)
				})
			)
		])
	);
</script>

<Section id="drag" {log}>
	<div class="grid min-w-0 gap-4 min-[1100px]:grid-cols-2">
		<div class="min-w-0">
			<p class="k-sheet-label mt-0 mb-1">{t('Pendientes', 'Pending')} · {pending.length}</p>
			<Grid
				bind:items={pending}
				{columns}
				aria-label={t('Pendientes', 'Pending')}
				class="demo-grid"
				style="height: 21rem"
				rowHeight={rowHeight()}
				selectionMode={narrow.current ? 'none' : 'multiple'}
				rowDragging={rowDraggingWith({ group: board })}
			/>
		</div>
		<div class="min-w-0">
			<p class="k-sheet-label mt-0 mb-1">{t('En preparación', 'Packing')} · {packing.length}</p>
			<Grid
				bind:items={packing}
				{columns}
				aria-label={t('En preparación', 'Packing')}
				class="demo-grid"
				style="height: 21rem"
				rowHeight={rowHeight()}
				rowDragging={rowDraggingWith({ group: board })}
			/>
		</div>
	</div>
	<div
		class="text-muted-foreground flex min-h-16 items-center justify-center gap-2 border border-dashed text-[0.8125rem] data-over:border-solid data-over:bg-red-500/10"
		{@attach board.zone({
			label: t('Papelera', 'Bin'),
			drop: (rows) => {
				const gone = new Set(rows.map((row) => row.id));
				pending = pending.filter((row) => !gone.has(row.id));
				packing = packing.filter((row) => !gone.has(row.id));
				trash += rows.length;
				log.add(`${t('A la papelera', 'To the bin')}: ${[...gone].join(', ')}`);
			}
		})}
	>
		<Trash class="size-4" />
		{t('Papelera', 'Bin')} · {trash}
	</div>

	<div class="flex min-w-0 flex-col gap-3">
		{#each [{ name: t('Vendido (cajas)', 'Sold (boxes)'), rows: sold }, { name: t('Objetivo', 'Target'), rows: target }] as part (part.rows)}
			<div class="min-w-0">
				<p class="k-sheet-label mt-0 mb-1">{part.name}</p>
				<Grid
					items={part.rows}
					columns={monthColumns}
					aria-label={part.name}
					aligned={together}
					class="demo-grid"
					rowHeight={rowHeight()}
				/>
			</div>
		{/each}
	</div>
</Section>

<script lang="ts">
	import { Button, Slider } from '@human-kit/ui';
	import { Grid, gridFor } from '@human-kit/ui/grid';
	import { sortRows } from '@human-kit/ui/grid/data';
	import { createFilter, filtering } from '@human-kit/ui/grid/filter';
	import { GroupPanel } from '@human-kit/ui/grid/group';
	import { menus } from '@human-kit/ui/grid/menu';
	import { serverRows } from '@human-kit/ui/grid/server';
	import { GridStatusBar } from '@human-kit/ui/grid/status-bar';
	import { categoryName, customers, money, products, whole } from '../lib/data';
	import Section from '../lib/Section.svelte';
	import Sw from '../lib/Sw.svelte';
	import { narrow, createLog, rowHeight, t } from '../lib/ui.svelte';

	const log = createLog();
	// The "server": 100,000 orders that stay in this object. The grid never gets all of them.
	const table = Array.from({ length: 100_000 }, (_, i) => {
		const client = customers[(i * 5 + Math.floor(i / 7)) % customers.length];
		const item = products[(i * 7 + Math.floor(i / 9)) % products.length];
		const units = 2 + ((i * 13) % 46);
		return {
			id: i + 1,
			customer: client.customer,
			country: client.country,
			category: item.category,
			product: item.product,
			total: units * item.price
		};
	});
	const countries = ['Argentina', 'Chile', 'Uruguay'];

	let latency = $state(600);
	let down = $state(false);
	let requests = $state(0);

	const orders = serverRows({
		// One new try: the error shows soon after the server goes down.
		retries: 1,
		// The parser of a row gives the types of the rows, the columns and the request.
		row: (input) => {
			if (
				typeof input !== 'object' ||
				!input ||
				!(
					'id' in input &&
					'customer' in input &&
					'country' in input &&
					'category' in input &&
					'product' in input &&
					'total' in input
				)
			)
				throw new Error('This is not an order.');
			return {
				id: Number(input.id),
				customer: String(input.customer),
				country: String(input.country),
				category: String(input.category),
				product: String(input.product),
				total: Number(input.total)
			};
		},
		load: async (request, signal) => {
			const { start, end, filter, sort, groupBy, groupPath } = request;
			requests += 1;
			log.add(
				`load ${start}–${end}${groupPath.length ? ` · ${groupPath.join(' / ')}` : ''}${filter ? ' · filter' : ''}${sort.length ? ` · sort ${sort.map((key) => key.field).join(', ')}` : ''}`
			);
			await new Promise((resolve) => setTimeout(resolve, latency));
			if (signal.aborted) throw new Error('aborted');
			if (down) {
				log.add(t('El servidor respondió con error.', 'The server answered with an error.'));
				throw new Error(t('El servidor no responde.', 'The server is down.'));
			}

			let list = filter ? table.filter(createFilter(table, filter)) : table;
			groupPath.forEach((value, level) => {
				list = list.filter((order) => order[groupBy[level]] === value);
			});
			const total = list.reduce((sum, order) => sum + order.total, 0);

			if (groupPath.length < groupBy.length) {
				const field = groupBy[groupPath.length];
				const levels = [...Map.groupBy(list, (order) => order[field])].sort(([a], [b]) =>
					String(a).localeCompare(String(b))
				);
				const groups = levels.map(([value, inside]) => ({
					value,
					count: inside.length,
					values: { total: inside.reduce((sum, order) => sum + order.total, 0) }
				}));
				return { groups: groups.slice(start, end), total: groups.length, aggregates: { total } };
			}
			const sorted = sort.length ? Array.from(sortRows(list, sort), (i) => list[i]) : list;
			return { rows: sorted.slice(start, end), total: list.length, aggregates: { total } };
		}
	});
	const grid = gridFor(orders, { filtering, menus });
</script>

<Section id="server" {log}>
	<div class="k-bar k-wrap">
		<Slider.Root
			value={latency}
			min={0}
			max={3000}
			step={100}
			onChange={(next) => (latency = Number(next))}
			class="k-field w-full max-w-72"
		>
			<Slider.Label class="k-label">{t('Demora', 'Latency')}</Slider.Label>
			<Slider.Track
				class="bg-border relative mx-2 h-1.5 min-w-0 flex-1 cursor-pointer before:absolute before:-inset-y-4 before:inset-x-0"
			>
				<Slider.Fill class="bg-foreground h-full" />
				<Slider.Thumb
					class="border-foreground bg-background z-1 size-4 rounded-full border-2 outline-none data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2"
				/>
			</Slider.Track>
			<span class="k-note min-w-14"><bdi>{whole(latency)} ms</bdi></span>
		</Slider.Root>
		<Sw
			label={t('Servidor caído', 'Server down')}
			checked={down}
			onchange={(next) => (down = next)}
		/>
		<Button.Root class="k-btn" onclick={() => orders.refresh()}
			>{t('Recargar', 'Reload')}</Button.Root
		>
		<span class="k-note">{t('Pedidos al servidor', 'Requests')}: {requests}</span>
	</div>

	<div class="flex min-w-0 flex-col">
		<GroupPanel {grid} />
		<Grid
			{grid}
			aria-label={t('Pedidos del servidor', 'Orders of the server')}
			class="demo-grid"
			style="height: min(33rem, 70dvh)"
			rowHeight={rowHeight()}
			selectionMode="multiple"
			onSelectionChange={() =>
				log.add(`selection: ${JSON.stringify(orders.selection).slice(0, 120)}`)}
			columns={[
				{ id: 'select', kind: 'selection', width: 44 },
				{
					accessorKey: 'id',
					header: t('Pedido', 'Order'),
					align: 'right',
					sortable: true,
					width: narrow.current ? 100 : 92
				},
				{
					accessorKey: 'customer',
					header: t('Cliente', 'Customer'),
					sortable: true,
					width: narrow.current ? 180 : 190
				},
				{
					accessorKey: 'country',
					header: t('País', 'Country'),
					sortable: true,
					defaultWidth: 150,
					resizable: true,
					filter: { type: 'set', values: countries }
				},
				{
					accessorKey: 'category',
					header: t('Rubro', 'Category'),
					sortable: true,
					defaultWidth: 140,
					resizable: true,
					format: (value) => categoryName(value),
					filter: { type: 'set', values: ['almacen', 'bebidas', 'dulces'] }
				},
				{
					accessorKey: 'product',
					header: t('Producto', 'Product'),
					sortable: true,
					width: '1fr',
					minWidth: 190
				},
				{
					accessorKey: 'total',
					header: 'Total',
					align: 'right',
					sortable: true,
					defaultWidth: 170,
					resizable: true,
					aggregate: 'sum',
					format: (total) => money(total)
				}
			]}
		/>
		<GridStatusBar {grid} />
	</div>
</Section>

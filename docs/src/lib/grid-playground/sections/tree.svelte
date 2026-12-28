<script lang="ts">
	import { Button } from '@human-kit/ui';
	import { defineColumns, Grid, gridFor, keySet } from '@human-kit/ui/grid';
	import { detail } from '@human-kit/ui/grid/detail';
	import { tree } from '@human-kit/ui/grid/tree';
	import {
		categoryName,
		customers,
		makeOrders,
		money,
		products,
		shortDate,
		statusName,
		whole
	} from '../lib/data';
	import Section from '../lib/Section.svelte';
	import Seg from '../lib/Seg.svelte';
	import { createLog, rowHeight, t } from '../lib/ui.svelte';

	type Node = { id: string; name: string; stock: number; value: number; children?: Node[] };

	const log = createLog();
	let view = $state<'tree' | 'detail'>('tree');

	const warehouses = ['Córdoba', 'Montevideo', 'Santiago'];
	const catalog: Node[] = warehouses.map((city, w) => ({
		id: city,
		name: city,
		stock: 0,
		value: 0,
		children: ['almacen', 'dulces', 'bebidas'].map((category) => ({
			id: `${city}/${category}`,
			name: category,
			stock: 0,
			value: 0,
			children: products
				.filter((item) => item.category === category)
				.map((item, i) => {
					const stock = 20 + ((w * 31 + i * 47 + item.price) % 180);
					return {
						id: `${city}/${item.product}`,
						name: item.product,
						stock,
						value: stock * item.price
					};
				})
		}))
	}));
	const files = gridFor(catalog, { tree });

	const orders = makeOrders(160);
	const accounts = customers.map((client, i) => {
		const own = orders.filter((order) => order.customer === client.customer);
		return {
			id: i + 1,
			customer: client.customer,
			city: client.city,
			orders: own.length,
			total: own.reduce((sum, order) => sum + order.total, 0),
			lines: own
		};
	});
	const masters = gridFor(accounts, { detail });
	let open = $state.raw(keySet([1]));

	let catalogColumns = $derived(
		defineColumns(catalog, [
			{
				accessorKey: 'name',
				header: t('Depósito / rubro / producto', 'Warehouse / category / product'),
				width: '1fr',
				minWidth: 250,
				rowHeader: true,
				format: (name) =>
					name === 'almacen' || name === 'dulces' || name === 'bebidas' ? categoryName(name) : name
			},
			{
				accessorKey: 'stock',
				header: 'Stock',
				align: 'right',
				defaultWidth: 110,
				resizable: true,
				aggregate: 'sum',
				format: (value) => whole(value)
			},
			{
				accessorKey: 'value',
				header: t('Valor', 'Value'),
				align: 'right',
				defaultWidth: 170,
				resizable: true,
				aggregate: 'sum',
				format: (value) => money(value)
			}
		])
	);
	let accountColumns = $derived(
		defineColumns(accounts, [
			{
				accessorKey: 'customer',
				header: t('Cliente', 'Customer'),
				width: '1fr',
				minWidth: 190,
				rowHeader: true
			},
			{ accessorKey: 'city', header: t('Ciudad', 'City'), defaultWidth: 150, resizable: true },
			{
				accessorKey: 'orders',
				header: t('Pedidos', 'Orders'),
				align: 'right',
				defaultWidth: 100,
				resizable: true
			},
			{
				accessorKey: 'total',
				header: 'Total',
				align: 'right',
				defaultWidth: 160,
				resizable: true,
				format: (value) => money(value)
			}
		])
	);
	let lineColumns = $derived(
		defineColumns(orders, [
			{
				accessorKey: 'id',
				header: t('Pedido', 'Order'),
				defaultWidth: 100,
				resizable: true,
				sortable: true
			},
			{
				accessorKey: 'date',
				header: t('Fecha', 'Date'),
				defaultWidth: 120,
				resizable: true,
				sortable: true,
				format: (value) => shortDate(value)
			},
			{ accessorKey: 'product', header: t('Producto', 'Product'), width: '1fr', minWidth: 200 },
			{
				accessorKey: 'status',
				header: t('Estado', 'Status'),
				defaultWidth: 120,
				resizable: true,
				format: (value) => statusName(value)
			},
			{
				accessorKey: 'total',
				header: 'Total',
				align: 'right',
				defaultWidth: 140,
				resizable: true,
				sortable: true,
				format: (value) => money(value)
			}
		])
	);
</script>

<Section id="tree" {log}>
	<div class="k-bar">
		<Seg
			label={t('Ver', 'Show')}
			value={view}
			options={[
				{ id: 'tree', name: t('Árbol', 'Tree') },
				{ id: 'detail', name: t('Detalles', 'Details') }
			]}
			onchange={(next) => (view = next)}
		/>
		{#if view === 'tree'}
			<div class="flex gap-1">
				<Button.Root class="k-btn" onclick={() => files.expansion.expandAll()}>
					{t('Abrir todo', 'Expand all')}
				</Button.Root>
				<Button.Root class="k-btn" onclick={() => files.expansion.collapseAll()}>
					{t('Cerrar todo', 'Collapse all')}
				</Button.Root>
			</div>
		{/if}
	</div>

	{#if view === 'tree'}
		<Grid
			grid={files}
			columns={catalogColumns}
			aria-label={t('Stock por depósito', 'Stock by warehouse')}
			class="demo-grid"
			style="height: min(32rem, 70dvh)"
			rowHeight={rowHeight()}
			getChildren={(node) => node.children}
			treeColumn="name"
			defaultExpanded={1}
			onExpandedChange={(state) => log.add(`onExpandedChange: ${JSON.stringify(state)}`)}
		/>
	{:else}
		<Grid
			grid={masters}
			columns={accountColumns}
			aria-label={t('Clientes', 'Customers')}
			class="demo-grid"
			style="height: min(36rem, 75dvh)"
			rowHeight={rowHeight()}
			bind:detailKeys={open}
			onDetailKeysChange={(keys) => log.add(`onDetailKeysChange: ${[...keys].join(', ') || '—'}`)}
		>
			{#snippet rowDetail({ row })}
				<div class="p-2 ps-6 pe-2">
					<Grid
						items={row.lines}
						columns={lineColumns}
						aria-label="{t('Pedidos de', 'Orders of')} {row.customer}"
						class="demo-grid"
						style="height: 14rem"
						rowHeight={rowHeight()}
					/>
				</div>
			{/snippet}
		</Grid>
	{/if}
</Section>

<script lang="ts">
	import { Button, Switch } from '@human-kit/ui';
	import { Grid, gridFor } from '@human-kit/ui/grid';
	import { sortRows } from '@human-kit/ui/grid/data';
	import { createFilter, filtering } from '@human-kit/ui/grid/filter';
	import { GroupPanel } from '@human-kit/ui/grid/group';
	import { menus } from '@human-kit/ui/grid/menu';
	import { serverRows } from '@human-kit/ui/grid/server';

	// The "server": 100,000 orders that stay in this object. The grid never gets all of them.
	const clients = ['Aurora', 'Borealis', 'Cumulus', 'Delta', 'Equinox', 'Fathom', 'Granite'];
	const countries = ['Argentina', 'Brazil', 'Chile', 'Mexico', 'Peru', 'Uruguay'];
	const table = Array.from({ length: 100_000 }, (_, i) => ({
		id: i + 1,
		client: `${clients[(i * 3) % 7]} ${1 + (i % 500)}`,
		country: countries[(i * 5) % 6],
		total: 40 + ((i * 7919) % 8000) / 4
	}));
	const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

	let down = $state(false);
	let request = $state('');

	const orders = serverRows({
		// The parser of a row gives the types of the rows, the columns and the request.
		row: (input) => {
			if (
				typeof input !== 'object' ||
				!input ||
				!('id' in input && 'client' in input && 'country' in input && 'total' in input)
			)
				throw new Error('This is not an order.');
			return {
				id: Number(input.id),
				client: String(input.client),
				country: String(input.country),
				total: Number(input.total)
			};
		},
		load: async ({ start, end, filter, sort, groupBy, groupPath }) => {
			request = `rows ${start} to ${end}`;
			await new Promise((resolve) => setTimeout(resolve, 400));
			if (down) throw new Error('The server is down.');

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

	const button =
		'inline-flex h-8 items-center border border-neutral-300 bg-white px-3 text-sm text-neutral-900 transition-colors duration-100 outline-none hover:bg-neutral-100 data-pressed:bg-neutral-200 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid pointer-coarse:h-10 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:data-[focus-visible=true]:outline-white';
</script>

<div class="flex w-full min-w-0 flex-col gap-3">
	<div class="flex flex-wrap items-center gap-2">
		<Button.Root onclick={() => orders.refresh()} class={button}>Refresh</Button.Root>
		<div class="flex items-center gap-2 text-sm text-neutral-900 dark:text-white">
			<Switch.Root
				id="grid-server-down"
				checked={down}
				onCheckedChange={(next) => (down = next)}
				class="touch-target group inline-flex h-4.5 w-7.5 shrink-0 cursor-pointer items-center border border-transparent bg-neutral-500 p-px transition-colors duration-100 outline-none data-[checked=true]:bg-neutral-900 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid dark:data-[checked=true]:bg-white dark:data-[focus-visible=true]:outline-white"
			>
				<Switch.Thumb
					class="block size-3.5 bg-white transition-transform duration-150 group-data-[checked=true]:translate-x-3 rtl:group-data-[checked=true]:-translate-x-3 motion-reduce:transition-none dark:bg-neutral-900"
				/>
			</Switch.Root>
			<label for="grid-server-down" class="cursor-pointer select-none">Server down</label>
		</div>
		<span class="ms-auto w-48 text-end text-xs text-neutral-600 tabular-nums dark:text-neutral-400">
			Last request: {request || 'none'}
		</span>
	</div>

	<GroupPanel {grid} />
	<Grid
		{grid}
		aria-label="Orders of the server"
		class="demo-grid"
		style="height: 360px"
		columns={[
			{
				accessorKey: 'id',
				header: 'Id',
				align: 'right',
				sortable: true,
				width: 90
			},
			{
				accessorKey: 'client',
				header: 'Client',
				sortable: true,
				width: '1fr',
				minWidth: 150
			},
			{
				accessorKey: 'country',
				header: 'Country',
				sortable: true,
				width: 130,
				filter: { type: 'set', values: countries }
			},
			{
				accessorKey: 'total',
				header: 'Total',
				align: 'right',
				sortable: true,
				width: 140,
				aggregate: 'sum',
				format: (total) => money.format(total)
			}
		]}
	/>
</div>

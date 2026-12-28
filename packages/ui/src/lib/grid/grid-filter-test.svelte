<script lang="ts">
	import { filtering } from './filter/index.js';
	import { grouping } from './group/index.js';
	import { ranges } from './range/index.js';
	import { filterFor, Grid, gridFor } from './index.js';

	let {
		display = 'menu',
		apply = 'auto',
		grouped = false,
		manual = false,
		locale = 'en-US',
		count = 8
	}: {
		display?: 'menu' | 'row' | 'both';
		apply?: 'auto' | 'button';
		grouped?: boolean;
		manual?: boolean;
		locale?: string;
		count?: number;
	} = $props();

	const clients = ['Ada', 'Grace', 'Linus', 'Margaret', 'Alan', 'Barbara', 'Edsger', 'Ken'];
	const countries = ['Chile', 'Peru', 'Spain', 'Chile', 'Peru', 'Chile', null, 'Spain'];
	const orders = $derived(
		Array.from({ length: count }, (_, i) => ({
			id: i + 1,
			client: count > 8 ? `${clients[i % 8]} ${i}` : clients[i % 8],
			country: countries[i % 8],
			total: (i + 1) * 10,
			due: new Date(2024 + (i > 5 ? 1 : 0), i % 12, i + 1),
			paid: i % 2 === 0
		}))
	);
	let filter = $state.raw(filterFor(() => orders));
	let quickFilter = $state('');
	const grid = gridFor(() => orders, {
		filtering,
		ranges,
		grouping: (() => grouped)() ? grouping : undefined
	});
	let external = $state(false);
	const externalFilter = $derived(
		external ? (order: (typeof orders)[number]) => order.total > 40 : undefined
	);
	const log: unknown[] = [];
	Object.assign(globalThis, {
		filters: {
			grid,
			get filter() {
				return filter;
			},
			set filter(next) {
				filter = next;
			},
			get quick() {
				return quickFilter;
			},
			log
		}
	});
</script>

<input aria-label="Search all" bind:value={quickFilter} />
<button onclick={() => (external = !external)}>External</button>
<Grid
	{grid}
	aria-label="Orders"
	style="width:900px;height:320px"
	{locale}
	bind:filter
	bind:quickFilter
	{externalFilter}
	manualFilter={manual}
	onFilterChange={(model) => log.push(model)}
	defaultGroupBy={grouped ? ['country'] : undefined}
	filterDisplay={display}
	filterApply={apply}
	filterDebounce={30}
	getKey={(order) => order.id}
	selectionMode="multiple"
	columns={[
		{ accessorKey: 'client', header: 'Client', width: 150, sortable: true },
		{ accessorKey: 'country', header: 'Country', width: 150, filter: 'set' },
		{ accessorKey: 'total', header: 'Total', width: 130, aggregate: 'sum', sortable: true },
		{ accessorKey: 'due', header: 'Due', width: 160 },
		{ accessorKey: 'paid', header: 'Paid', width: 120 },
		{ id: 'own', header: 'Own', width: 120 }
	]}
>
	{#snippet cell_own({ row })}{row.id % 2 ? 'odd' : 'even'}{/snippet}
	{#snippet filter_own({ value, set })}
		<button onclick={() => set(value ? undefined : { op: '>', value: 0 })}>Own filter</button>
	{/snippet}
</Grid>

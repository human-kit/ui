<script lang="ts">
	import { multiSort as sorting } from './sort/index.js';
	import { Grid, gridFor, sortFor, sortsFor } from './index.js';

	const orders = [
		{ id: 1, country: 'Peru', total: 10 },
		{ id: 2, country: 'Chile', total: 20 },
		{ id: 3, country: 'Peru', total: 30 },
		{ id: 4, country: 'Chile', total: 40 }
	];
	let {
		first = []
	}: { first?: { column: 'country' | 'total'; direction: 'ascending' | 'descending' }[] } =
		$props();
	const grid = gridFor(() => orders, { sorting });
	// svelte-ignore state_referenced_locally
	let list = $state.raw(sortsFor(() => orders, first));
	let one = $state.raw(sortFor(() => orders));
	Object.assign(globalThis, {
		sorts: {
			grid,
			get list() {
				return list;
			},
			get one() {
				return one;
			},
			set(next: typeof list) {
				list = next;
			}
		}
	});
</script>

<Grid
	{grid}
	aria-label="Orders"
	style="width:600px;height:300px"
	bind:sortDescriptors={list}
	bind:sortDescriptor={one}
	columns={[
		{ accessorKey: 'country', header: 'Country', width: 200, sortable: true },
		{ accessorKey: 'total', header: 'Total', width: 200, sortable: true }
	]}
/>

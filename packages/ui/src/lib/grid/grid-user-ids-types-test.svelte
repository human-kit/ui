<!--
	A check of the types of the ids of the columns that the user makes, and of the errors of the options
	whose module is off. `pnpm check` reads this file. It does not run.
-->
<script lang="ts">
	import { calculating } from './calculated/index.js';
	import { duplicating } from './duplicate/index.js';
	import { filtering } from './filter/index.js';
	import { renaming } from './rename/index.js';
	import { Grid, gridFor } from './index.js';

	type Order = { id: number; client: string; price: number };
	let { orders }: { orders: Order[] } = $props();

	const grid = gridFor(() => orders, { calculating, duplicating, filtering }, [
		{ accessorKey: 'client' },
		{ accessorKey: 'price' }
	]);
	const plain = gridFor(() => orders, { filtering });

	export function ids() {
		grid.filtering.set({ field: 'calc:total', op: '>', value: 10 });
		grid.filtering.set({
			and: [
				{ field: 'price~1', op: '>', value: 1 },
				{ field: 'client~1', op: 'contains', value: 'a' }
			]
		});
		grid.filtering.clear('calc:total');
		grid.setSort({ column: 'calc:total', direction: 'ascending' });
		grid.setSort({ column: 'price~2', direction: 'ascending' });
		// @ts-expect-error: a copy of a number is not a text
		grid.filtering.set({ field: 'price~1', op: 'contains', value: 'a' });
		// @ts-expect-error: a copy of a column that the grid does not have
		grid.filtering.set({ field: 'cost~1', op: 'blank' });
		// @ts-expect-error: a grid without `calculating` has no calculated columns
		plain.filtering.set({ field: 'calc:total', op: 'blank' });
		// @ts-expect-error: a wrong id
		grid.setSort({ column: 'pric', direction: 'ascending' });
	}
</script>

<Grid {grid} aria-label="Orders" filter={{ field: 'calc:total', op: '>', value: 1 }} />

<Grid
	items={orders}
	aria-label="Wrong"
	columns={[
		// @ts-expect-error: the module `renaming` is not on
		{ accessorKey: 'client', rename: true }
	]}
/>

<Grid
	items={orders}
	aria-label="Right"
	{renaming}
	columns={[{ accessorKey: 'client', rename: true }]}
/>

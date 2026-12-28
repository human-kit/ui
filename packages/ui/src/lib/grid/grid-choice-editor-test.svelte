<script lang="ts">
	import { editing, applyEdits } from './edit/index.js';
	import { Grid } from './index.js';

	type Order = { id: number; city: string; tags: ('new' | 'paid' | 'late')[] };
	let rows = $state.raw<Order[]>([
		{ id: 1, city: 'Lanús', tags: ['new'] },
		{ id: 2, city: 'Salta', tags: ['paid', 'new'] }
	]);
	(globalThis as unknown as { choiceRows: () => Order[] }).choiceRows = () => rows;
</script>

<Grid
	items={rows}
	aria-label="Orders"
	style="height: 200px"
	{editing}
	onEdit={(edits) => (rows = applyEdits(rows, edits))}
	columns={[
		{ accessorKey: 'city', edit: { options: ['Lanús', 'Quilmes', 'Salta'], search: true } },
		{ accessorKey: 'tags', edit: { options: ['new', 'paid', 'late'], multiple: true } }
	]}
/>

<Grid
	items={rows}
	aria-label="Wrong"
	{editing}
	columns={[
		// @ts-expect-error: a text takes one value
		{ accessorKey: 'city', edit: { options: ['Lanús'], multiple: true } },
		// @ts-expect-error: not one of the values of the list
		{ accessorKey: 'tags', edit: { options: ['open'], multiple: true } }
	]}
/>

<script lang="ts">
	import { Grid, type SortDescriptor } from './index.js';
	let {
		defaultSortDescriptor,
		onSortChange
	}: {
		defaultSortDescriptor?: SortDescriptor;
		onSortChange?: (d: SortDescriptor | undefined) => void;
	} = $props();
</script>

<Grid
	items={[{ id: 'row-1', name: 'Ada', amount: 10 }]}
	aria-label="Invoices"
	{defaultSortDescriptor}
	{onSortChange}
	columns={[
		{ id: 'name', header: 'Name', sortable: true },
		{ id: 'amount', header: 'Amount', sortable: true }
	]}
/>

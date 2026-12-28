<script lang="ts">
	import { editing } from './edit/index.js';
	import { Grid, rangesFor } from './index.js';
	import { ranges } from './range/index.js';

	type Order = { id: number; client: string; total: number };
	const orders: Order[] = [1, 2, 3].map((id) => ({ id, client: `Client ${id}`, total: id * 10 }));
	let selectedRanges = $state(rangesFor(() => orders));
</script>

<button
	type="button"
	onclick={() =>
		(selectedRanges = [
			{ anchor: { key: 2, column: 'total' }, focus: { key: 3, column: 'total' } }
		])}
>
	Choose
</button>
<output data-testid="chosen">
	{selectedRanges.map((r) => `${r.anchor.column}${r.anchor.key}:${r.focus.column}${r.focus.key}`)}
</output>
<Grid
	items={orders}
	columns={[{ accessorKey: 'client' }, { accessorKey: 'total', edit: true }]}
	aria-label="Orders"
	style="width:400px;height:200px"
	{editing}
	{ranges}
	bind:selectedRanges
>
	{#snippet rangeStatus({ sum, count })}
		<output data-testid="totals">{count} {sum}</output>
	{/snippet}
</Grid>
<Grid
	items={orders}
	columns={[{ accessorKey: 'total' }]}
	aria-label="First range"
	style="width:200px;height:200px"
	{ranges}
	defaultSelectedRanges={[
		{ anchor: { key: 1, column: 'total' }, focus: { key: 2, column: 'total' } }
	]}
>
	{#snippet rangeStatus({ sum, count })}
		<output data-testid="first">{count} {sum}</output>
	{/snippet}
</Grid>

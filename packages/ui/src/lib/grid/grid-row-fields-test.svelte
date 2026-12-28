<script lang="ts">
	import { Grid } from './index.js';
	import Field from './grid-row-fields-field-test.svelte';

	let { navigation = 'none' }: { navigation?: 'none' | 'grid' } = $props();
	let lines = $state.raw(Array.from({ length: 200 }, (_, id) => ({ id, name: `Line ${id}` })));
	export const remove = (id: number) => (lines = lines.filter((line) => line.id !== id));
	export const reverse = () => (lines = lines.toReversed());
</script>

<Grid
	items={lines}
	aria-label="Lines"
	style="height:300px"
	rowHeight={30}
	keyboardNavigation={navigation}
	columns={[
		{ accessorKey: 'name', interactive: true },
		{ id: 'remove', interactive: true }
	]}
>
	{#snippet cell_name({ row })}<Field label={row.name} value={row.name} />{/snippet}
	{#snippet cell_remove({ row })}
		<button type="button" aria-label="Remove {row.name}" onclick={() => remove(row.id)}>x</button>
	{/snippet}
</Grid>

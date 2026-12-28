<script lang="ts">
	import { Grid } from './index.js';
	let {
		keyboardNavigation = 'row',
		selectionBehavior = 'toggle',
		count = 2000,
		element = $bindable()
	}: {
		keyboardNavigation?: 'row' | 'grid';
		selectionBehavior?: 'toggle' | 'replace';
		count?: number;
		element?: HTMLElement;
	} = $props();
	let selected = $state.raw<Set<string | number>>(new Set());
	const patients = $derived(
		Array.from({ length: count }, (_, i) => ({
			id: `HC-${String(i + 1).padStart(4, '0')}`,
			name: `Patient ${i + 1}`
		}))
	);
</script>

<Grid
	items={patients}
	aria-label="Patients"
	selectionMode="multiple"
	{selectionBehavior}
	{keyboardNavigation}
	bind:selectedKeys={selected}
	bind:element
	style="height:320px"
	rowAttributes={(p) => ({ 'data-item-id': p.id })}
	columns={[
		{ id: 'record', accessorKey: 'id', header: 'Record' },
		{ id: 'name', header: 'Name', rowHeader: true }
	]}
/>
<output data-testid="selected-count">{selected.size}</output>

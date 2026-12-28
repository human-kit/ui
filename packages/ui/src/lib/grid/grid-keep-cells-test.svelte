<script lang="ts">
	import { Grid } from './index.js';
	let lines = $state.raw([
		{ id: 1, name: 'Pear', qty: 1, note: 'a' },
		{ id: 2, name: 'Fig', qty: 2, note: 'b' }
	]);
	let { wide = false, order = 'normal' }: { wide?: boolean; order?: 'normal' | 'other' } = $props();
	const list = $derived(order === 'normal' ? ['name', 'qty', 'note'] : ['note', 'name']);
	// A new array with each change of the lines, as a form makes it.
	const columns = $derived.by(() => {
		void lines;
		return list.map((id) => ({
			id,
			header: `${id} ${lines.length}`,
			interactive: true,
			resizable: true,
			defaultWidth: wide ? 200 : 100,
			class: wide ? 'is-wide' : 'is-narrow',
			renderCell: field,
			renderHeader: title
		}));
	});
	const set = (id: number, name: string) =>
		(lines = lines.map((line) => (line.id === id ? { ...line, name } : line)));
</script>

{#snippet title({ column }: { column: { header?: string } })}<button>{column.header}</button
	>{/snippet}
{#snippet field({ row, id }: { row: (typeof lines)[number]; id: string })}
	<input
		style="width:100%;box-sizing:border-box"
		aria-label="{id} {row.id}"
		value={id === 'name' ? row.name : ''}
		oninput={(event) => id === 'name' && set(row.id, event.currentTarget.value)}
	/>
{/snippet}
<Grid items={lines} {columns} aria-label="Lines" keyboardNavigation="none" />

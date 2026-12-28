<script lang="ts">
	import { gridAlignment } from './align/index.js';
	import { menus } from './menu/index.js';
	import { cellNotes } from './notes/index.js';
	import { overlays } from './overlays/index.js';
	import { pagination } from './pagination/index.js';
	import { printing } from './print/index.js';
	import { cellTooltips } from './tooltip/index.js';
	import { cellNotesFor, defineColumns, gridFor, Grid } from './index.js';

	let { setup = 'notes', locale = 'en-US' }: { setup?: string; locale?: string } = $props();
	const rows = Array.from({ length: 300 }, (_, i) => ({
		id: i,
		name: `Person ${i}`,
		bio: 'A very long text that does not fit in its cell at all'
	}));
	const columns = defineColumns(
		() => rows,
		[
			{ accessorKey: 'name', header: 'Name', defaultWidth: 140, resizable: true },
			{ accessorKey: 'bio', header: 'Bio', width: 100 }
		]
	);
	const together = gridAlignment();
	const noted = gridFor(rows, { tooltips: cellTooltips, notes: cellNotes, printing }, columns);
	const menued = gridFor(rows, { notes: cellNotes, menus }, columns);
	const paged = gridFor(rows, { tooltips: cellTooltips, pagination, printing });
	const first = gridFor(rows, { aligned: together }, columns);
	const other = gridFor(rows, { aligned: together }, columns);
	let notes = $state.raw(cellNotesFor(() => rows, columns));
	let loading = $state(true);
	let error = $state(false);
	let items = $state.raw<typeof rows>([]);
	let retries = $state(0);
	Object.assign(globalThis, {
		extrasTest: {
			get grid() {
				return (() => setup)() === 'notes' ? noted : (() => setup)() === 'pages' ? paged : first;
			},
			other,
			get notes() {
				return notes;
			},
			get retries() {
				return retries;
			},
			state(next: { loading?: boolean; error?: boolean; rows?: number }) {
				if (next.loading !== undefined) loading = next.loading;
				if (next.error !== undefined) error = next.error;
				if (next.rows !== undefined) items = rows.slice(0, next.rows);
			}
		}
	});
</script>

{#if setup === 'menu'}
	<Grid grid={menued} aria-label="People" {locale} style="height:300px;width:400px" />
{:else if setup === 'notes'}
	<Grid
		grid={noted}
		bind:cellNotes={notes}
		aria-label="People"
		{locale}
		style="height:300px;width:400px"
		rowHeight={32}
	/>
{:else if setup === 'pages'}
	<Grid
		grid={paged}
		columns={[
			{ accessorKey: 'name', header: 'Name', tooltip: (row) => `Number ${row.id}` },
			{ accessorKey: 'bio', header: 'Bio', width: 100 }
		]}
		pageSize={10}
		aria-label="People"
		style="height:300px;width:400px"
		rowHeight={32}
	>
		{#snippet cellTooltip({ row, column })}
			<b>{column} of {row.id}</b>
		{/snippet}
	</Grid>
{:else if setup === 'load'}
	<Grid
		{items}
		{columns}
		{overlays}
		{loading}
		loadError={error}
		onRetry={() => retries++}
		aria-label="People"
		{locale}
		style="height:300px;width:400px"
		rowHeight={32}
	/>
{:else}
	<Grid grid={first} aria-label="People" style="height:200px;width:200px" />
	<Grid grid={other} aria-label="Totals" style="height:100px;width:200px" />
{/if}

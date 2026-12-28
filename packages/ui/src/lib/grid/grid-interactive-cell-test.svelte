<script lang="ts">
	import { Grid, type CellCtx } from './index.js';
	const rows = [
		{ id: 'danilo', email: 'danilo@example.com', group: 'Developer' },
		{ id: 'zahra', email: 'zahra@example.com', group: 'Admin' }
	];
	let log = $state<string[]>([]);
</script>

{#snippet control({ row }: CellCtx<(typeof rows)[number]>)}
	<input data-testid={`group-input-${row.id}`} aria-label={`Group ${row.id}`} value={row.group} />
	<button type="button" data-testid={`group-button-${row.id}`}>Open group menu</button>
{/snippet}
<Grid
	items={rows}
	aria-label="Interactive users table"
	onRowAction={(id) => (log = [...log, String(id)])}
	columns={[
		{ id: 'email', header: 'Email', rowHeader: true },
		{ id: 'group', header: 'Group', interactive: true, renderCell: control }
	]}
	cellAttributes={({ column, key }) =>
		column.id === 'group' ? { 'data-testid': `interactive-cell-${key}` } : {}}
/>
<output data-testid="row-action-log">{JSON.stringify(log)}</output>

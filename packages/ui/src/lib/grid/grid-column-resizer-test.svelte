<script lang="ts">
	import { Grid, type SortDescriptor, type Width } from './index.js';
	let widths = $state.raw<Map<string, Width>>(
		new Map([
			['email', 200],
			['group', 160]
		])
	);
	let sort = $state<SortDescriptor>();
	let started = $state('');
	let ended = $state<Record<string, Width>>({});
	const rows = [
		{ id: 'danilo', email: 'danilo.fernandez+workspace-owner@example.com', group: 'Developer' },
		{ id: 'zahra', email: 'zahra@example.com', group: 'Admin' }
	];
</script>

<Grid
	items={rows}
	aria-label="Resizable users table"
	bind:columnWidths={widths}
	bind:sortDescriptor={sort}
	onColumnResizeStart={(id) => (started = id)}
	onColumnResizeEnd={(w) => (ended = Object.fromEntries(w))}
	columns={[
		{
			id: 'email',
			header: 'Email',
			rowHeader: true,
			minWidth: 120,
			resizable: true,
			headerAttributes: { 'data-testid': 'email-header-cell' }
		},
		{
			id: 'group',
			header: 'Group',
			minWidth: 100,
			maxWidth: 260,
			sortable: true,
			resizable: true,
			headerAttributes: { 'data-testid': 'group-header-cell' }
		}
	]}
/>
<output data-testid="column-widths">{JSON.stringify(Object.fromEntries(widths))}</output>
<output data-testid="sort-descriptor">{sort ? `${sort.column}:${sort.direction}` : ''}</output>
<output data-testid="resize-start-column">{started}</output>
<output data-testid="resize-end-widths">{JSON.stringify(ended)}</output>

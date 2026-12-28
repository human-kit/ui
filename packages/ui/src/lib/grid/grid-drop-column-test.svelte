<script lang="ts">
	import { Grid } from './index.js';
	const rows = [
		{ id: 'danilo', email: 'danilo@example.com', group: 'Developer', role: 'Owner' },
		{ id: 'zahra', email: 'zahra@example.com', group: 'Admin', role: 'Viewer' }
	];
	let withGroup = $state(true);
	const columns = $derived(
		(withGroup ? ['email', 'group', 'role'] : ['email', 'role']).map((id) => ({
			id,
			rowHeader: id === 'email',
			headerAttributes: { 'data-testid': `${id}-header` }
		}))
	);
</script>

<Grid
	items={rows}
	aria-label="Drop column table"
	{columns}
	cellAttributes={({ column, key }) => ({ 'data-testid': `${column.id}-cell-${key}` })}
/>
<button type="button" data-testid="drop-group" onclick={() => (withGroup = false)}
	>Drop group</button
>

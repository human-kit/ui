<script lang="ts">
	import { Grid } from './index.js';
	const rows = [
		{ id: 'danilo', email: 'danilo@example.com', group: 'Developer' },
		{ id: 'zahra', email: 'zahra@example.com', group: 'Admin' }
	];
	const base = [
		{
			id: 'email',
			header: 'Email',
			rowHeader: true,
			headerAttributes: { 'data-testid': 'email-header' }
		},
		{ id: 'group', header: 'Group', headerAttributes: { 'data-testid': 'group-header' } }
	];
	let reversed = $state(false);
</script>

<Grid
	items={rows}
	aria-label="Reorder table"
	columns={reversed ? [base[1], base[0]] : base}
	cellAttributes={({ column, key }) => ({ 'data-testid': `${column.id}-cell-${key}` })}
/>
<button type="button" data-testid="toggle-order" onclick={() => (reversed = !reversed)}
	>Toggle order</button
>

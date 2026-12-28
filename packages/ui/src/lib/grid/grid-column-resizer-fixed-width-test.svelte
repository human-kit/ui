<script lang="ts">
	import { Grid, type Width } from './index.js';
	let widths = $state.raw<Map<string, Width> | undefined>(undefined);
</script>

<div style="">
	<Grid
		items={[
			{
				id: 'danilo',
				email: 'danilo.fernandez+workspace-owner@example.com',
				group: 'Developer',
				role: 'Developer'
			}
		]}
		aria-label="Fixed"
		bind:columnWidths={widths}
		columns={[
			{
				id: 'email',
				header: 'Email',
				resizable: true,
				rowHeader: true,
				width: 220,
				minWidth: 220,
				maxWidth: 220,
				headerAttributes: { 'data-testid': 'fixed-email-header-cell' }
			},
			{
				id: 'role',
				header: 'Role',
				resizable: true,
				defaultWidth: 180,
				minWidth: 120,
				headerAttributes: { 'data-testid': 'role-header-cell' }
			}
		]}
	/>
</div>
<output data-testid="column-widths"
	>{JSON.stringify(Object.fromEntries(widths ?? new Map()))}</output
>

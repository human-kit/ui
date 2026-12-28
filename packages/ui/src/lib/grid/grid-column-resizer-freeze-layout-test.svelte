<script lang="ts">
	import { Grid, type Width } from './index.js';
	let widths = $state.raw<Map<string, Width> | undefined>(undefined);
</script>

<div style="width: 640px">
	<Grid
		items={[
			{
				id: 'danilo',
				email: 'danilo.fernandez+workspace-owner@example.com',
				group: 'Developer',
				role: 'Developer'
			}
		]}
		aria-label="Freeze layout table"
		bind:columnWidths={widths}
		columns={[
			{
				id: 'email',
				header: 'Email',
				resizable: true,
				rowHeader: true,
				minWidth: 80,
				headerAttributes: { 'data-testid': 'freeze-email-header-cell' }
			},
			{
				id: 'group',
				header: 'Group',
				resizable: true,
				minWidth: 80,
				headerAttributes: { 'data-testid': 'freeze-group-header-cell' }
			}
		]}
	/>
</div>
<output data-testid="freeze-column-widths"
	>{JSON.stringify(Object.fromEntries(widths ?? new Map()))}</output
>

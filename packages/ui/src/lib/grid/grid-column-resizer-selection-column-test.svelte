<script lang="ts">
	import { Grid, type Width } from './index.js';
	let widths = $state.raw<Map<string, Width> | undefined>(undefined);
</script>

<div style="width: 760px">
	<Grid
		items={[
			{
				id: 'danilo',
				email: 'danilo.fernandez+workspace-owner@example.com',
				group: 'Developer',
				role: 'Developer'
			}
		]}
		aria-label="Selection column"
		selectionMode="multiple"
		bind:columnWidths={widths}
		columns={[
			{
				id: 'selection',
				kind: 'selection',
				width: 64,
				headerAttributes: { 'data-testid': 'selection-header-cell' }
			},
			{
				id: 'email',
				header: 'Email',
				resizable: true,
				rowHeader: true,
				minWidth: 120,
				headerAttributes: { 'data-testid': 'selection-email-header-cell' }
			},
			{
				id: 'group',
				header: 'Group',
				minWidth: 100,
				maxWidth: 260,
				headerAttributes: { 'data-testid': 'selection-group-header-cell' }
			}
		]}
	/>
</div>
<output data-testid="selection-column-widths"
	>{JSON.stringify(Object.fromEntries(widths ?? new Map()))}</output
>

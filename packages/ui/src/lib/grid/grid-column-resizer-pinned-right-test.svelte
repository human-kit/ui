<script lang="ts">
	import { Grid, type Width } from './index.js';
	let widths = $state.raw<Map<string, Width> | undefined>(
		new Map<string, Width>([
			['email', 200],
			['group', 160]
		])
	);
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
		aria-label="Pinned"
		bind:columnWidths={widths}
		columns={[
			{
				id: 'email',
				header: 'Email',
				rowHeader: true,
				minWidth: 120,
				headerAttributes: { 'data-testid': 'pinned-email-header-cell' }
			},
			{
				id: 'group',
				header: 'Group',
				resizable: true,
				minWidth: 100,
				maxWidth: 260,
				pin: 'right',
				headerAttributes: { 'data-testid': 'pinned-group-header-cell' }
			}
		]}
	/>
</div>
<output data-testid="pinned-column-widths"
	>{JSON.stringify(Object.fromEntries(widths ?? new Map()))}</output
>

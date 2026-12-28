<script lang="ts">
	import { Grid, type Width } from './index.js';
	let widths = $state.raw<Map<string, Width> | undefined>(undefined);
</script>

<div
	data-testid="padded-relative-container"
	style="width: 640px; box-sizing: border-box; padding: 12px; border: 1px solid transparent"
>
	<Grid
		items={[{ id: 'danilo', name: 'Danilo Fernandez', region: 'Buenos Aires', plan: 'Enterprise' }]}
		aria-label="padded-container"
		bind:columnWidths={widths}
		columns={[
			{
				id: 'name',
				header: 'Name',
				resizable: true,
				rowHeader: true,
				headerAttributes: { 'data-testid': 'padded-name-header-cell' }
			},
			{
				id: 'region',
				header: 'Region',
				resizable: true,
				defaultWidth: 180,
				minWidth: 140,
				headerAttributes: { 'data-testid': 'padded-region-header-cell' }
			},
			{
				id: 'plan',
				header: 'Plan',
				resizable: true,
				headerAttributes: { 'data-testid': 'padded-plan-header-cell' }
			}
		]}
	/>
</div>
<output data-testid="padded-relative-widths"
	>{JSON.stringify(Object.fromEntries(widths ?? new Map()))}</output
>

<script lang="ts">
	import { Grid, type Width } from './index.js';
	let widths = $state.raw<Map<string, Width> | undefined>(undefined);
</script>

<div style="width: 640px">
	<Grid
		items={[{ id: 'danilo', name: 'Danilo Fernandez', region: 'Buenos Aires', plan: 'Enterprise' }]}
		aria-label="Overflow"
		bind:columnWidths={widths}
		columns={[
			{
				id: 'name',
				header: 'Name',
				resizable: true,
				rowHeader: true,
				width: 240,
				headerAttributes: { 'data-testid': 'overflow-name-header-cell' }
			},
			{
				id: 'region',
				header: 'Region',
				resizable: true,
				defaultWidth: 180,
				minWidth: 140,
				headerAttributes: { 'data-testid': 'overflow-region-header-cell' }
			},
			{
				id: 'plan',
				header: 'Plan',
				resizable: true,
				headerAttributes: { 'data-testid': 'overflow-plan-header-cell' }
			}
		]}
	/>
</div>
<output data-testid="overflow-column-widths"
	>{JSON.stringify(Object.fromEntries(widths ?? new Map()))}</output
>

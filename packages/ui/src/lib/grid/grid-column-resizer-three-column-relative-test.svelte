<script lang="ts">
	import { Grid, type Width } from './index.js';
	let widths = $state.raw<Map<string, Width> | undefined>(undefined);
</script>

<div data-testid="three-column-relative-container" style="width: 640px; box-sizing: border-box">
	<Grid
		items={[{ id: 'danilo', name: 'Danilo Fernandez', region: 'Buenos Aires', plan: 'Enterprise' }]}
		aria-label="three-column-relative"
		bind:columnWidths={widths}
		columns={[
			{
				id: 'name',
				header: 'Name',
				resizable: true,
				rowHeader: true,
				headerAttributes: { 'data-testid': 'three-column-name-header-cell' }
			},
			{
				id: 'region',
				header: 'Region',
				resizable: true,
				defaultWidth: 180,
				minWidth: 140,
				headerAttributes: { 'data-testid': 'three-column-region-header-cell' }
			},
			{
				id: 'plan',
				header: 'Plan',
				resizable: true,
				headerAttributes: { 'data-testid': 'three-column-plan-header-cell' }
			}
		]}
	/>
</div>
<output data-testid="three-column-relative-widths"
	>{JSON.stringify(Object.fromEntries(widths ?? new Map()))}</output
>

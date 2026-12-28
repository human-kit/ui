<script lang="ts">
	import { Grid, type Width } from './index.js';
	let widths = $state.raw<Map<string, Width> | undefined>(undefined);
</script>

<div data-testid="narrow-min-width-container" style="width: 240px">
	<Grid
		items={[
			{
				id: 'pr',
				request: 'PR-001',
				requester: 'Ana Gomez',
				area: 'Ops',
				status: 'Pending',
				total: '$1,520'
			}
		]}
		aria-label="Narrow"
		bind:columnWidths={widths}
		columns={[
			{
				id: 'request',
				header: 'Request',
				resizable: true,
				rowHeader: true,
				minWidth: 75,
				headerAttributes: { 'data-testid': 'narrow-request-header-cell' }
			},
			{
				id: 'requester',
				header: 'Requester',
				minWidth: 140,
				headerAttributes: { 'data-testid': 'narrow-requester-header-cell' }
			},
			{
				id: 'area',
				header: 'Area',
				headerAttributes: { 'data-testid': 'narrow-area-header-cell' }
			},
			{
				id: 'status',
				header: 'Status',
				headerAttributes: { 'data-testid': 'narrow-status-header-cell' }
			},
			{
				id: 'total',
				header: 'Total',
				headerAttributes: { 'data-testid': 'narrow-total-header-cell' }
			}
		]}
	/>
</div>
<output data-testid="narrow-min-width-widths"
	>{JSON.stringify(Object.fromEntries(widths ?? new Map()))}</output
>

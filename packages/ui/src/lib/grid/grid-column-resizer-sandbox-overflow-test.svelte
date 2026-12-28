<script lang="ts">
	import { Grid, type Width } from './index.js';
	let widths = $state.raw<Map<string, Width> | undefined>(undefined);
</script>

<div data-testid="sandbox-overflow-container" style="width: 920px">
	<Grid
		items={Array.from({ length: 24 }, (_, i) => ({
			id: `row-${i + 1}`,
			request: `PR-${i + 1}`,
			requester: 'Ana Gomez',
			area: 'Quality',
			status: 'Review',
			priority: 'Low',
			total: 850 + i * 137
		}))}
		aria-label="Sandbox"
		selectionMode="multiple"
		style="max-height:320px"
		bind:columnWidths={widths}
		columns={[
			{ id: 'selection', kind: 'selection', width: 44 },
			{
				id: 'request',
				header: 'Request',
				resizable: true,
				rowHeader: true,
				defaultWidth: 350,
				headerAttributes: { 'data-testid': 'sandbox-request-header-cell' }
			},
			{
				id: 'requester',
				header: 'Requester',
				headerAttributes: { 'data-testid': 'sandbox-requester-header-cell' }
			},
			{
				id: 'area',
				header: 'Area',
				headerAttributes: { 'data-testid': 'sandbox-area-header-cell' }
			},
			{
				id: 'status',
				header: 'Status',
				headerAttributes: { 'data-testid': 'sandbox-status-header-cell' }
			},
			{
				id: 'priority',
				header: 'Priority',
				headerAttributes: { 'data-testid': 'sandbox-priority-header-cell' }
			},
			{
				id: 'total',
				header: 'Total',
				headerAttributes: { 'data-testid': 'sandbox-total-header-cell' }
			}
		]}
	/>
</div>
<output data-testid="sandbox-overflow-widths"
	>{JSON.stringify(Object.fromEntries(widths ?? new Map()))}</output
>

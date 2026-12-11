<script lang="ts">
	import { DataGrid } from '../index.js';
	import type { DataGridColumnWidth } from '../root/context.svelte.js';

	let currentColumnWidths = $state<Map<string, DataGridColumnWidth> | undefined>(undefined);
	const rows = Array.from({ length: 24 }, (_, index) => ({
		id: `row-${index + 1}`,
		request: `PR-${String(index + 1).padStart(4, '0')}`,
		requester: ['Ana Gomez', 'Lucas Perez', 'Mara Silva', 'Juan Torres'][index % 4],
		area: ['Production', 'Logistics', 'Maintenance', 'Quality'][index % 4],
		status: ['Pending', 'Review', 'Approved'][index % 3],
		priority: ['Low', 'Medium', 'High'][index % 3],
		total: 850 + index * 137
	}));
</script>

<div
	data-testid="sandbox-overflow-container"
	style="width: 920px; max-height: 320px; overflow: auto;"
>
	<DataGrid.Root
		aria-label="Sandbox overflow table"
		selectionMode="multiple"
		bind:columnWidths={currentColumnWidths}
		class="min-w-full border-collapse text-left"
	>
		<DataGrid.Header>
			<DataGrid.Row>
				<DataGrid.Column id="selection" textValue="Selection" width={44}>
					<DataGrid.ColumnHeaderCell data-testid="sandbox-selection-header-cell">
						<DataGrid.Checkbox />
					</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
				<DataGrid.Column id="request" textValue="Request" rowHeader defaultWidth={350}>
					<DataGrid.ColumnHeaderCell data-testid="sandbox-request-header-cell">
						<div class="flex items-center justify-between gap-3">
							<span>Request</span>
							<DataGrid.ColumnResizer
								data-testid="sandbox-request-resizer"
								class="inline-flex w-3 cursor-col-resize justify-center"
							/>
						</div>
					</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
				<DataGrid.Column id="requester" textValue="Requester">
					<DataGrid.ColumnHeaderCell>Requester</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
				<DataGrid.Column id="area" textValue="Area">
					<DataGrid.ColumnHeaderCell>Area</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
				<DataGrid.Column id="status" textValue="Status">
					<DataGrid.ColumnHeaderCell>Status</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
				<DataGrid.Column id="priority" textValue="Priority">
					<DataGrid.ColumnHeaderCell>Priority</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
				<DataGrid.Column id="total" textValue="Total">
					<DataGrid.ColumnHeaderCell data-testid="sandbox-total-header-cell">
						<div class="flex w-full justify-end">Total</div>
					</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
			</DataGrid.Row>
		</DataGrid.Header>

		<DataGrid.Body>
			{#each rows as row (row.id)}
				<DataGrid.Row id={row.id}>
					<DataGrid.Cell>
						<DataGrid.Checkbox />
					</DataGrid.Cell>
					<DataGrid.Cell>{row.request}</DataGrid.Cell>
					<DataGrid.Cell>{row.requester}</DataGrid.Cell>
					<DataGrid.Cell>{row.area}</DataGrid.Cell>
					<DataGrid.Cell>{row.status}</DataGrid.Cell>
					<DataGrid.Cell>{row.priority}</DataGrid.Cell>
					<DataGrid.Cell>
						<div class="flex w-full justify-end">${row.total.toLocaleString()}</div>
					</DataGrid.Cell>
				</DataGrid.Row>
			{/each}
		</DataGrid.Body>
	</DataGrid.Root>
</div>

<output data-testid="sandbox-overflow-widths"
	>{JSON.stringify(Object.fromEntries(currentColumnWidths ?? new Map()))}</output
>

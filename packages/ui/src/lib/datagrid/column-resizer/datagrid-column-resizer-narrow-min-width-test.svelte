<script lang="ts">
	import { DataGrid } from '../index.js';
	import type { DataGridColumnWidth } from '../root/context.svelte.js';

	let currentColumnWidths = $state<Map<string, DataGridColumnWidth> | undefined>(undefined);
</script>

<div data-testid="narrow-min-width-container" style="width: 240px; overflow-x: auto;">
	<DataGrid.Root
		aria-label="Narrow min width table"
		bind:columnWidths={currentColumnWidths}
		class="min-w-full border-collapse text-left"
	>
		<DataGrid.Header>
			<DataGrid.Row>
				<DataGrid.Column id="request" rowHeader textValue="Request" minWidth={75}>
					<DataGrid.ColumnHeaderCell data-testid="narrow-request-header-cell">
						<div class="flex items-center justify-between gap-3">
							<span>Request</span>
							<DataGrid.ColumnResizer
								data-testid="narrow-request-resizer"
								class="inline-flex w-3 cursor-col-resize justify-center"
							/>
						</div>
					</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
				<DataGrid.Column id="requester" textValue="Requester" minWidth={140}>
					<DataGrid.ColumnHeaderCell data-testid="narrow-requester-header-cell">
						<div class="flex items-center justify-between gap-3">
							<span>Requester</span>
							<DataGrid.ColumnResizer class="inline-flex w-3 cursor-col-resize justify-center" />
						</div>
					</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
				<DataGrid.Column id="area" textValue="Area">
					<DataGrid.ColumnHeaderCell data-testid="narrow-area-header-cell">
						<div class="flex items-center justify-between gap-3">
							<span>Area</span>
							<DataGrid.ColumnResizer class="inline-flex w-3 cursor-col-resize justify-center" />
						</div>
					</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
				<DataGrid.Column id="status" textValue="Status">
					<DataGrid.ColumnHeaderCell data-testid="narrow-status-header-cell">
						<div class="flex items-center justify-between gap-3">
							<span>Status</span>
							<DataGrid.ColumnResizer class="inline-flex w-3 cursor-col-resize justify-center" />
						</div>
					</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
				<DataGrid.Column id="total" textValue="Total">
					<DataGrid.ColumnHeaderCell data-testid="narrow-total-header-cell">
						<div class="flex items-center justify-between gap-3">
							<span>Total</span>
							<DataGrid.ColumnResizer class="inline-flex w-3 cursor-col-resize justify-center" />
						</div>
					</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
			</DataGrid.Row>
		</DataGrid.Header>

		<DataGrid.Body>
			<DataGrid.Row id="pr-001">
				<DataGrid.Cell>PR-001</DataGrid.Cell>
				<DataGrid.Cell>Ana Gomez</DataGrid.Cell>
				<DataGrid.Cell>Ops</DataGrid.Cell>
				<DataGrid.Cell>Pending</DataGrid.Cell>
				<DataGrid.Cell>$1,520</DataGrid.Cell>
			</DataGrid.Row>
		</DataGrid.Body>
	</DataGrid.Root>
</div>

<output data-testid="narrow-min-width-widths"
	>{JSON.stringify(Object.fromEntries(currentColumnWidths ?? new Map()))}</output
>

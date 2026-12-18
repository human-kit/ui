<script lang="ts">
	import { DataGrid, type DataGridColumnWidth } from '../index.js';

	let {
		width = 800,
		fill = '1fr',
		resizable = false,
		defaultColumnWidths
	}: {
		width?: number;
		/** The width of the last column; `null` leaves it implicit. */
		fill?: DataGridColumnWidth | null;
		resizable?: boolean;
		defaultColumnWidths?: Array<[string, DataGridColumnWidth]>;
	} = $props();

	// Three columns with a declared px width and one that fills what they leave.
	const columns: Array<{ id: string; label: string; width?: DataGridColumnWidth }> = [
		{ id: 'name', label: 'Name', width: 140 },
		{ id: 'status', label: 'Status', width: 120 },
		{ id: 'amount', label: 'Amount', width: 96 },
		{ id: 'notes', label: 'Notes' }
	];
</script>

<div style="width: {width}px">
	<DataGrid.Root aria-label="Invoices" {defaultColumnWidths}>
		<DataGrid.Header>
			<DataGrid.Row>
				{#each columns as column (column.id)}
					<DataGrid.Column
						id={column.id}
						textValue={column.label}
						defaultWidth={column.id === 'notes' ? (fill ?? undefined) : column.width}
						minWidth={column.id === 'notes' ? 120 : undefined}
					>
						<DataGrid.ColumnHeaderCell data-column={column.id}>
							{column.label}
							{#if resizable}<DataGrid.ColumnResizer />{/if}
						</DataGrid.ColumnHeaderCell>
					</DataGrid.Column>
				{/each}
			</DataGrid.Row>
		</DataGrid.Header>
		<DataGrid.Body>
			<DataGrid.Row id="row-1">
				{#each columns as column (column.id)}
					<DataGrid.Cell data-column={column.id}>{column.label} value</DataGrid.Cell>
				{/each}
			</DataGrid.Row>
		</DataGrid.Body>
	</DataGrid.Root>
</div>

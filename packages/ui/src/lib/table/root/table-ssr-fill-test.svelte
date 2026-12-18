<script lang="ts">
	import { Table, type TableColumnWidth } from '../index.js';

	let {
		width = 800,
		fill = '1fr',
		resizable = false,
		defaultColumnWidths
	}: {
		width?: number;
		/** The width of the last column; `null` leaves it implicit. */
		fill?: TableColumnWidth | null;
		resizable?: boolean;
		defaultColumnWidths?: Array<[string, TableColumnWidth]>;
	} = $props();

	// Three columns with a declared px width and one that fills what they leave.
	const columns: Array<{ id: string; label: string; width?: TableColumnWidth }> = [
		{ id: 'name', label: 'Name', width: 140 },
		{ id: 'status', label: 'Status', width: 120 },
		{ id: 'amount', label: 'Amount', width: 96 },
		{ id: 'notes', label: 'Notes' }
	];
</script>

<div style="width: {width}px">
	<Table.Root aria-label="Invoices" {defaultColumnWidths}>
		<Table.Header>
			<Table.Row>
				{#each columns as column (column.id)}
					<Table.Column
						id={column.id}
						textValue={column.label}
						defaultWidth={column.id === 'notes' ? (fill ?? undefined) : column.width}
						minWidth={column.id === 'notes' ? 120 : undefined}
					>
						<Table.ColumnHeaderCell data-column={column.id}>
							{column.label}
							{#if resizable}<Table.ColumnResizer />{/if}
						</Table.ColumnHeaderCell>
					</Table.Column>
				{/each}
			</Table.Row>
		</Table.Header>
		<Table.Body>
			<Table.Row id="row-1">
				{#each columns as column (column.id)}
					<Table.Cell data-column={column.id}>{column.label} value</Table.Cell>
				{/each}
			</Table.Row>
		</Table.Body>
	</Table.Root>
</div>

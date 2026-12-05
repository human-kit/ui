<script lang="ts">
	import { DataGrid } from '../index.js';

	type DemoRow = {
		id: string;
		email: string;
		group: string;
	};

	type ColumnDefinition = {
		id: 'email' | 'group';
		label: string;
		isRowHeader?: boolean;
	};

	const rows: DemoRow[] = [
		{ id: 'danilo', email: 'danilo@example.com', group: 'Developer' },
		{ id: 'zahra', email: 'zahra@example.com', group: 'Admin' }
	];

	const baseColumns: ColumnDefinition[] = [
		{ id: 'email', label: 'Email', isRowHeader: true },
		{ id: 'group', label: 'Group' }
	];

	let reversed = $state(false);
	const orderedColumns = $derived.by(() =>
		reversed ? [baseColumns[1], baseColumns[0]] : baseColumns
	);

	function getCellContent(row: DemoRow, columnId: ColumnDefinition['id']) {
		return row[columnId];
	}
</script>

<DataGrid.Root aria-label="Reorder table">
	<DataGrid.Header>
		<DataGrid.Row>
			{#each orderedColumns as column (column.id)}
				<DataGrid.Column id={column.id} rowHeader={column.isRowHeader} textValue={column.label}>
					<DataGrid.ColumnHeaderCell data-testid={`${column.id}-header`}>
						{column.label}
					</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
			{/each}
		</DataGrid.Row>
	</DataGrid.Header>

	<DataGrid.Body>
		{#each rows as row (row.id)}
			<DataGrid.Row id={row.id}>
				{#each orderedColumns as column (column.id)}
					<DataGrid.Cell data-testid={`${column.id}-cell-${row.id}`}>
						{getCellContent(row, column.id)}
					</DataGrid.Cell>
				{/each}
			</DataGrid.Row>
		{/each}
	</DataGrid.Body>
</DataGrid.Root>

<button type="button" data-testid="toggle-order" onclick={() => (reversed = !reversed)}>
	Toggle order
</button>

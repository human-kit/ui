<script lang="ts">
	import { getDataGridSsrMinWidth, DataGrid, type DataGridColumnWidth } from '../index.js';

	type Column = {
		id: string;
		label: string;
		width?: DataGridColumnWidth;
		defaultWidth?: DataGridColumnWidth;
		minWidth?: number;
		resizable?: boolean;
	};

	// A list wider than its box: px columns, two that take a share in `%` with different floors,
	// and the last one flexible, with no width of its own.
	const columns: Column[] = [
		{ id: 'name', label: 'Name', defaultWidth: 160, minWidth: 120, resizable: true },
		{ id: 'email', label: 'Email', defaultWidth: '30%', minWidth: 180, resizable: true },
		{ id: 'team', label: 'Team', defaultWidth: '30%', minWidth: 120, resizable: true },
		{ id: 'role', label: 'Role', defaultWidth: 180, minWidth: 140, resizable: true },
		{ id: 'created', label: 'Created', minWidth: 200 },
		{ id: 'actions', label: 'Actions', width: 32 }
	];
</script>

<div data-testid="box" style="width: 640px; overflow: auto;">
	<DataGrid.Root aria-label="Widths" ssrMinDataGridWidth={getDataGridSsrMinWidth(columns)}>
		<DataGrid.Header>
			<DataGrid.Row>
				{#each columns as column (column.id)}
					<DataGrid.Column
						id={column.id}
						textValue={column.label}
						width={column.width}
						defaultWidth={column.defaultWidth}
						minWidth={column.minWidth}
					>
						<DataGrid.ColumnHeaderCell data-column={column.id}>
							{column.label}
							{#if column.resizable}<DataGrid.ColumnResizer />{/if}
						</DataGrid.ColumnHeaderCell>
					</DataGrid.Column>
				{/each}
			</DataGrid.Row>
		</DataGrid.Header>
		<DataGrid.Body>
			<DataGrid.Row id="row-1">
				{#each columns as column (column.id)}
					<DataGrid.Cell>{column.label} value</DataGrid.Cell>
				{/each}
			</DataGrid.Row>
		</DataGrid.Body>
	</DataGrid.Root>
</div>

<script>
	import { DataGrid } from '@human-kit/ui/datagrid';
	import { rows } from './data.js';

	let { tick = 0 } = $props();
	const columns = [
		{ id: 'name', label: 'Name', rowHeader: true },
		{ id: 'city', label: 'City' },
		{ id: 'amount', label: 'Amount' }
	];
</script>

<DataGrid.Root aria-label="Orders">
	<DataGrid.Header>
		<DataGrid.Row>
			{#each columns as column (column.id)}
				<DataGrid.Column id={column.id} rowHeader={column.rowHeader} textValue={column.label}>
					<DataGrid.ColumnHeaderCell>{column.label}</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
			{/each}
		</DataGrid.Row>
	</DataGrid.Header>
	<DataGrid.Body>
		{#each rows as row (row.id)}
			<DataGrid.Row id={row.id}>
				<DataGrid.Cell>{row.name}</DataGrid.Cell>
				<DataGrid.Cell>{row.city}</DataGrid.Cell>
				<DataGrid.Cell>{row.amount + tick}</DataGrid.Cell>
			</DataGrid.Row>
		{/each}
		<DataGrid.EmptyState>No orders</DataGrid.EmptyState>
	</DataGrid.Body>
</DataGrid.Root>

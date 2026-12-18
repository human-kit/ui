<script lang="ts">
	import { DataGrid, type DataGridSortDescriptor } from '../index.js';

	let {
		defaultSortDescriptor,
		onSortChange
	}: {
		defaultSortDescriptor?: DataGridSortDescriptor;
		onSortChange?: (descriptor: DataGridSortDescriptor | undefined) => void;
	} = $props();
</script>

<DataGrid.Root aria-label="Invoices" {defaultSortDescriptor} {onSortChange}>
	<DataGrid.Header>
		<DataGrid.Row>
			<DataGrid.Column id="name" textValue="Name">
				<DataGrid.ColumnHeaderCell data-column="name">
					<DataGrid.SortTrigger>Name</DataGrid.SortTrigger>
				</DataGrid.ColumnHeaderCell>
			</DataGrid.Column>
			<DataGrid.Column id="amount" textValue="Amount">
				<DataGrid.ColumnHeaderCell data-column="amount">
					<DataGrid.SortTrigger>Amount</DataGrid.SortTrigger>
				</DataGrid.ColumnHeaderCell>
			</DataGrid.Column>
		</DataGrid.Row>
	</DataGrid.Header>
	<DataGrid.Body>
		<DataGrid.Row id="row-1">
			<DataGrid.Cell>Ada</DataGrid.Cell>
			<DataGrid.Cell>10</DataGrid.Cell>
		</DataGrid.Row>
	</DataGrid.Body>
</DataGrid.Root>

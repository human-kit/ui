<script lang="ts">
	import { Table, type TableSortDescriptor } from '../index.js';

	let {
		defaultSortDescriptor,
		onSortChange
	}: {
		defaultSortDescriptor?: TableSortDescriptor;
		onSortChange?: (descriptor: TableSortDescriptor | undefined) => void;
	} = $props();
</script>

<Table.Root aria-label="Invoices" {defaultSortDescriptor} {onSortChange}>
	<Table.Header>
		<Table.Row>
			<Table.Column id="name" textValue="Name">
				<Table.ColumnHeaderCell data-column="name">
					<Table.SortTrigger>Name</Table.SortTrigger>
				</Table.ColumnHeaderCell>
			</Table.Column>
			<Table.Column id="amount" textValue="Amount">
				<Table.ColumnHeaderCell data-column="amount">
					<Table.SortTrigger>Amount</Table.SortTrigger>
				</Table.ColumnHeaderCell>
			</Table.Column>
		</Table.Row>
	</Table.Header>
	<Table.Body>
		<Table.Row id="row-1">
			<Table.Cell>Ada</Table.Cell>
			<Table.Cell>10</Table.Cell>
		</Table.Row>
	</Table.Body>
</Table.Root>

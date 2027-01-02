<script lang="ts">
	import { Table } from '../index.js';
	import type {
		TableColumnWidth,
		TableSelectionKey,
		TableSortDescriptor
	} from './context.svelte.js';

	/** Whether the parent takes the values that the grid writes to its bindings. */
	let { accepts = true }: { accepts?: boolean } = $props();

	let selectedKeys = $state.raw<Iterable<TableSelectionKey>>(['a']);
	let sortDescriptor = $state.raw<TableSortDescriptor>({
		column: 'name',
		direction: 'ascending'
	});
	let columnWidths = $state.raw(
		new Map<string, TableColumnWidth>([
			['name', 120],
			['city', 160]
		])
	);
</script>

<Table.Root
	aria-label="Controlled"
	selectionMode="multiple"
	style="border-collapse: collapse;"
	bind:selectedKeys={() => selectedKeys, (keys) => accepts && keys && (selectedKeys = keys)}
	bind:sortDescriptor={() => sortDescriptor, (sort) => accepts && sort && (sortDescriptor = sort)}
	bind:columnWidths={() => columnWidths, (widths) => accepts && widths && (columnWidths = widths)}
>
	<Table.Header>
		<Table.Row>
			{#each ['name', 'city'] as column (column)}
				<Table.Column id={column}>
					<Table.ColumnHeaderCell data-testid="header-{column}">
						<Table.SortTrigger data-testid="sort-{column}">{column}</Table.SortTrigger>
						<Table.ColumnResizer data-testid="resizer-{column}" />
					</Table.ColumnHeaderCell>
				</Table.Column>
			{/each}
		</Table.Row>
	</Table.Header>
	<Table.Body>
		{#each ['a', 'b', 'c'] as id (id)}
			<Table.Row {id} data-testid="row-{id}">
				<Table.Cell>{id}</Table.Cell>
				<Table.Cell>{id}</Table.Cell>
			</Table.Row>
		{/each}
	</Table.Body>
</Table.Root>

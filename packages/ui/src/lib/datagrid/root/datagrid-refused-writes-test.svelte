<script lang="ts">
	import { DataGrid } from '../index.js';
	import type {
		DataGridColumnWidth,
		DataGridSelectionKey,
		DataGridSortDescriptor
	} from './context.svelte.js';

	/** Whether the parent takes the values that the grid writes to its bindings. */
	let { accepts = true }: { accepts?: boolean } = $props();

	let selectedKeys = $state.raw<Iterable<DataGridSelectionKey>>(['a']);
	let sortDescriptor = $state.raw<DataGridSortDescriptor>({
		column: 'name',
		direction: 'ascending'
	});
	let columnWidths = $state.raw(
		new Map<string, DataGridColumnWidth>([
			['name', 120],
			['city', 160]
		])
	);
</script>

<DataGrid.Root
	aria-label="Controlled"
	selectionMode="multiple"
	style="border-collapse: collapse;"
	bind:selectedKeys={() => selectedKeys, (keys) => accepts && keys && (selectedKeys = keys)}
	bind:sortDescriptor={() => sortDescriptor, (sort) => accepts && sort && (sortDescriptor = sort)}
	bind:columnWidths={() => columnWidths, (widths) => accepts && widths && (columnWidths = widths)}
>
	<DataGrid.Header>
		<DataGrid.Row>
			{#each ['name', 'city'] as column (column)}
				<DataGrid.Column id={column}>
					<DataGrid.ColumnHeaderCell data-testid="header-{column}">
						<DataGrid.SortTrigger data-testid="sort-{column}">{column}</DataGrid.SortTrigger>
						<DataGrid.ColumnResizer data-testid="resizer-{column}" />
					</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
			{/each}
		</DataGrid.Row>
	</DataGrid.Header>
	<DataGrid.Body>
		{#each ['a', 'b', 'c'] as id (id)}
			<DataGrid.Row {id} data-testid="row-{id}">
				<DataGrid.Cell>{id}</DataGrid.Cell>
				<DataGrid.Cell>{id}</DataGrid.Cell>
			</DataGrid.Row>
		{/each}
	</DataGrid.Body>
</DataGrid.Root>

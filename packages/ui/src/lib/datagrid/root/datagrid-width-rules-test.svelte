<script lang="ts">
	import { DataGrid } from '../index.js';
	import type { DataGridColumnWidth } from './context.svelte.js';

	let {
		order = $bindable(['a', 'b', 'c']),
		hidden = $bindable<string[]>([]),
		widths = $bindable<Map<string, DataGridColumnWidth>>(
			new Map([
				['a', 100],
				['b', 120],
				['c', 140]
			])
		)
	}: {
		order?: string[];
		hidden?: string[];
		widths?: Map<string, DataGridColumnWidth>;
	} = $props();
</script>

<div style="width: 800px">
	<DataGrid.Root aria-label="Rules" bind:columnWidths={widths} bind:hiddenColumns={hidden}>
		<DataGrid.Header>
			<DataGrid.Row>
				{#each order as id (id)}
					<DataGrid.Column {id} textValue={id}>
						<DataGrid.ColumnHeaderCell data-h={id}>
							{id}
							<DataGrid.ColumnResizer data-testid={`resizer-${id}`} style="width: 8px" />
						</DataGrid.ColumnHeaderCell>
					</DataGrid.Column>
				{/each}
			</DataGrid.Row>
		</DataGrid.Header>
		<DataGrid.Body>
			<DataGrid.Row id="r1">
				{#each order as id (id)}
					<DataGrid.Cell data-c={id}>{id}</DataGrid.Cell>
				{/each}
			</DataGrid.Row>
		</DataGrid.Body>
	</DataGrid.Root>
</div>

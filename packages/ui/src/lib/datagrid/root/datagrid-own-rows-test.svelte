<script lang="ts">
	import { DataGrid } from '../index.js';
	import OwnRow from './datagrid-own-row-test.svelte';

	const rows = ['a', 'b', 'c'].map((id) => ({ id }));
</script>

<DataGrid.Root aria-label="Own rows" selectionMode="multiple">
	<DataGrid.Header>
		<DataGrid.Row>
			{#each ['name', 'city'] as column (column)}
				<DataGrid.Column id={column}>
					<DataGrid.ColumnHeaderCell>{column}</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
			{/each}
		</DataGrid.Row>
	</DataGrid.Header>
	<DataGrid.Body items={rows}>
		{#snippet children(row)}
			<OwnRow id={row.id}>
				<DataGrid.Cell>name {row.id}</DataGrid.Cell>
				<DataGrid.Cell>city {row.id}</DataGrid.Cell>
			</OwnRow>
		{/snippet}
	</DataGrid.Body>
</DataGrid.Root>

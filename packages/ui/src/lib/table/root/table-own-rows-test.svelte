<script lang="ts">
	import { Table } from '../index.js';
	import OwnRow from './table-own-row-test.svelte';

	const rows = ['a', 'b', 'c'].map((id) => ({ id }));
</script>

<Table.Root aria-label="Own rows" selectionMode="multiple">
	<Table.Header>
		<Table.Row>
			{#each ['name', 'city'] as column (column)}
				<Table.Column id={column}>
					<Table.ColumnHeaderCell>{column}</Table.ColumnHeaderCell>
				</Table.Column>
			{/each}
		</Table.Row>
	</Table.Header>
	<Table.Body items={rows}>
		{#snippet children(row)}
			<OwnRow id={row.id}>
				<Table.Cell>name {row.id}</Table.Cell>
				<Table.Cell>city {row.id}</Table.Cell>
			</OwnRow>
		{/snippet}
	</Table.Body>
</Table.Root>

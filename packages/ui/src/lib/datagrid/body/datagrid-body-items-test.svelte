<script lang="ts">
	import { DataGrid } from '../index.js';

	type DemoRow = {
		id: string;
		email: string;
		group: string;
	};

	const rows: DemoRow[] = Array.from({ length: 120 }, (_, index) => {
		const sequence = index + 1;
		return {
			id: `row-${String(sequence).padStart(3, '0')}`,
			email: `user${sequence}@example.com`,
			group: sequence % 2 === 0 ? 'Admin' : 'Developer'
		};
	});
</script>

<div style="max-height: 240px; overflow: auto;">
	<DataGrid.Root aria-label="Virtualized users table">
		<DataGrid.Header>
			<DataGrid.Row>
				<DataGrid.Column id="email" rowHeader textValue="Email">
					<DataGrid.ColumnHeaderCell>Email</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
				<DataGrid.Column id="group" textValue="Group">
					<DataGrid.ColumnHeaderCell>Group</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
			</DataGrid.Row>
		</DataGrid.Header>

		<DataGrid.Body items={rows} virtualizer={{ rowHeight: 32 }}>
			{#snippet children(row)}
				<DataGrid.Row id={row.id} data-item-id={row.id}>
					<DataGrid.Cell>{row.email}</DataGrid.Cell>
					<DataGrid.Cell>{row.group}</DataGrid.Cell>
				</DataGrid.Row>
			{/snippet}
			{#snippet empty()}
				<DataGrid.EmptyState>No users found.</DataGrid.EmptyState>
			{/snippet}
		</DataGrid.Body>
	</DataGrid.Root>
</div>

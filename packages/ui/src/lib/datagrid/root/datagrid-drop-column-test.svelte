<script lang="ts">
	import { DataGrid } from '../index.js';

	type DemoRow = { id: string; email: string; group: string; role: string };
	type ColumnId = 'email' | 'group' | 'role';

	const rows: DemoRow[] = [
		{ id: 'danilo', email: 'danilo@example.com', group: 'Developer', role: 'Owner' },
		{ id: 'zahra', email: 'zahra@example.com', group: 'Admin', role: 'Viewer' }
	];

	let withGroup = $state(true);
	const columns = $derived<ColumnId[]>(withGroup ? ['email', 'group', 'role'] : ['email', 'role']);
</script>

<DataGrid.Root aria-label="Drop column table">
	<DataGrid.Header>
		<DataGrid.Row>
			{#each columns as column (column)}
				<DataGrid.Column id={column} rowHeader={column === 'email'} textValue={column}>
					<DataGrid.ColumnHeaderCell data-testid={`${column}-header`}
						>{column}</DataGrid.ColumnHeaderCell
					>
				</DataGrid.Column>
			{/each}
		</DataGrid.Row>
	</DataGrid.Header>

	<DataGrid.Body>
		{#each rows as row (row.id)}
			<DataGrid.Row id={row.id}>
				{#each columns as column (column)}
					<DataGrid.Cell data-testid={`${column}-cell-${row.id}`}>{row[column]}</DataGrid.Cell>
				{/each}
			</DataGrid.Row>
		{/each}
	</DataGrid.Body>
</DataGrid.Root>

<button type="button" data-testid="drop-group" onclick={() => (withGroup = false)}
	>Drop group</button
>

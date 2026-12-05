<script lang="ts">
	import { DataGrid } from '../index.js';
	import type { DataGridSelectionKey } from '../root/context.svelte.js';

	type DemoRow = {
		id: string;
		email: string;
		group: string;
	};

	const rows: DemoRow[] = [
		{ id: 'danilo', email: 'danilo@example.com', group: 'Developer' },
		{ id: 'zahra', email: 'zahra@example.com', group: 'Admin' }
	];

	let rowActionLog = $state<string[]>([]);

	function handleRowAction(id: DataGridSelectionKey) {
		rowActionLog = [...rowActionLog, String(id)];
	}
</script>

<DataGrid.Root aria-label="Interactive users table" onRowAction={handleRowAction}>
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

	<DataGrid.Body>
		{#each rows as row (row.id)}
			<DataGrid.Row id={row.id}>
				<DataGrid.Cell>{row.email}</DataGrid.Cell>
				<DataGrid.InteractiveCell data-testid={`interactive-cell-${row.id}`}>
					<input
						data-testid={`group-input-${row.id}`}
						aria-label={`Group ${row.id}`}
						value={row.group}
					/>
					<button type="button" data-testid={`group-button-${row.id}`}>Open group menu</button>
				</DataGrid.InteractiveCell>
			</DataGrid.Row>
		{/each}
	</DataGrid.Body>
</DataGrid.Root>

<output data-testid="row-action-log">{JSON.stringify(rowActionLog)}</output>

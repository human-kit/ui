<script lang="ts">
	import { DataGrid } from '../index.js';
	import type { DataGridColumnWidth } from '../root/context.svelte.js';

	let currentColumnWidths = $state<Map<string, DataGridColumnWidth>>(
		new Map([
			['email', 200],
			['group', 160]
		])
	);
</script>

<DataGrid.Root aria-label="Pinned users table" bind:columnWidths={currentColumnWidths}>
	<DataGrid.Header>
		<DataGrid.Row>
			<DataGrid.Column id="email" rowHeader textValue="Email" minWidth={120}>
				<DataGrid.ColumnHeaderCell>Email</DataGrid.ColumnHeaderCell>
			</DataGrid.Column>
			<DataGrid.Column id="group" textValue="Group" minWidth={100} maxWidth={260} pin="right">
				<DataGrid.ColumnHeaderCell>
					Group
					<DataGrid.ColumnResizer data-testid="pinned-group-resizer" class="w-3" />
				</DataGrid.ColumnHeaderCell>
			</DataGrid.Column>
		</DataGrid.Row>
	</DataGrid.Header>

	<DataGrid.Body>
		<DataGrid.Row id="zahra">
			<DataGrid.Cell>zahra@example.com</DataGrid.Cell>
			<DataGrid.Cell>Admin</DataGrid.Cell>
		</DataGrid.Row>
	</DataGrid.Body>
</DataGrid.Root>

<output data-testid="pinned-column-widths"
	>{JSON.stringify(Object.fromEntries(currentColumnWidths))}</output
>

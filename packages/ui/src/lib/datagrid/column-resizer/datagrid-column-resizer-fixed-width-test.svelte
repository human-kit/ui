<script lang="ts">
	import { DataGrid } from '../index.js';
	import type { DataGridColumnWidth } from '../root/context.svelte.js';

	let currentColumnWidths = $state<Map<string, DataGridColumnWidth>>(new Map());
</script>

<DataGrid.Root aria-label="Fixed width table" bind:columnWidths={currentColumnWidths}>
	<DataGrid.Header>
		<DataGrid.Row>
			<DataGrid.Column
				id="email"
				rowHeader
				textValue="Email"
				width={220}
				minWidth={220}
				maxWidth={220}
			>
				<DataGrid.ColumnHeaderCell>
					<div class="flex items-center justify-between gap-3">
						<span>Email</span>
						<DataGrid.ColumnResizer
							data-testid="fixed-email-resizer"
							class="inline-flex w-3 cursor-col-resize justify-center"
						/>
					</div>
				</DataGrid.ColumnHeaderCell>
			</DataGrid.Column>
			<DataGrid.Column id="role" textValue="Role" defaultWidth={180} minWidth={120}>
				<DataGrid.ColumnHeaderCell>
					<div class="flex items-center justify-between gap-3">
						<span>Role</span>
						<DataGrid.ColumnResizer
							data-testid="role-resizer"
							class="inline-flex w-3 cursor-col-resize justify-center"
						/>
					</div>
				</DataGrid.ColumnHeaderCell>
			</DataGrid.Column>
		</DataGrid.Row>
	</DataGrid.Header>

	<DataGrid.Body>
		<DataGrid.Row id="danilo">
			<DataGrid.Cell>danilo.fernandez+workspace-owner@example.com</DataGrid.Cell>
			<DataGrid.Cell>Developer</DataGrid.Cell>
		</DataGrid.Row>
		<DataGrid.Row id="zahra">
			<DataGrid.Cell>zahra@example.com</DataGrid.Cell>
			<DataGrid.Cell>Admin</DataGrid.Cell>
		</DataGrid.Row>
	</DataGrid.Body>
</DataGrid.Root>

<output data-testid="column-widths"
	>{JSON.stringify(Object.fromEntries(currentColumnWidths))}</output
>

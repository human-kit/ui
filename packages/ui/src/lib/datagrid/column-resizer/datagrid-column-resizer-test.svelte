<script lang="ts">
	import { DataGrid } from '../index.js';
	import type { DataGridColumnWidth, DataGridSortDescriptor } from '../root/context.svelte.js';

	let currentColumnWidths = $state<Map<string, DataGridColumnWidth>>(
		new Map([
			['email', 200],
			['group', 160]
		])
	);
	let currentSortDescriptor = $state<DataGridSortDescriptor | undefined>(undefined);
	let resizeStartColumnId = $state('');
	let resizeEndWidths = $state<Record<string, DataGridColumnWidth>>({});
</script>

<DataGrid.Root
	aria-label="Resizable users table"
	bind:columnWidths={currentColumnWidths}
	bind:sortDescriptor={currentSortDescriptor}
	onColumnResizeStart={(columnId) => {
		resizeStartColumnId = columnId;
	}}
	onColumnResizeEnd={(widths) => {
		resizeEndWidths = Object.fromEntries(widths);
	}}
>
	<DataGrid.Header>
		<DataGrid.Row>
			<DataGrid.Column id="email" rowHeader textValue="Email" minWidth={120}>
				<DataGrid.ColumnHeaderCell data-testid="email-header-cell">
					<div class="flex items-center justify-between gap-3">
						<span>Email</span>
						<DataGrid.ColumnResizer
							data-testid="email-resizer"
							class="inline-flex w-3 cursor-col-resize justify-center"
						/>
					</div>
				</DataGrid.ColumnHeaderCell>
			</DataGrid.Column>
			<DataGrid.Column id="group" textValue="Group" minWidth={100} maxWidth={260}>
				<DataGrid.ColumnHeaderCell data-testid="group-header-cell">
					<div class="flex items-center justify-between gap-3">
						<DataGrid.SortTrigger data-testid="group-sort-trigger">Group</DataGrid.SortTrigger>
						<DataGrid.ColumnResizer
							data-testid="group-resizer"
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
<output data-testid="sort-descriptor"
	>{currentSortDescriptor
		? `${currentSortDescriptor.column}:${currentSortDescriptor.direction}`
		: ''}</output
>
<output data-testid="resize-start-column">{resizeStartColumnId}</output>
<output data-testid="resize-end-widths">{JSON.stringify(resizeEndWidths)}</output>

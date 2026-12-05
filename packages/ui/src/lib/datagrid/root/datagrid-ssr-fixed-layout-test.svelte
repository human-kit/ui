<script lang="ts">
	import { DataGrid } from '../index.js';

	let { width = 300 }: { width?: number } = $props();

	// One column with a px width, the others without one: their text is wider than the box
	// leaves them, as in a list on a phone.
	const columns = [
		{ id: 'select', label: '', width: 24 },
		{ id: 'name', label: 'Patient name' },
		{ id: 'doctor', label: 'Attending doctor' },
		{ id: 'cycle', label: 'Cycle day' },
		{ id: 'next', label: 'Next visit' }
	];
</script>

<div class="box" style="width: {width}px">
	<DataGrid.Root aria-label="Patients">
		<DataGrid.Header>
			<DataGrid.Row>
				{#each columns as column (column.id)}
					<DataGrid.Column
						id={column.id}
						textValue={column.label || column.id}
						width={column.width}
					>
						<DataGrid.ColumnHeaderCell data-column={column.id} style="white-space: nowrap">
							{column.label}
						</DataGrid.ColumnHeaderCell>
					</DataGrid.Column>
				{/each}
			</DataGrid.Row>
		</DataGrid.Header>
		<DataGrid.Body>
			<DataGrid.Row id="row-1">
				{#each columns as column (column.id)}
					<DataGrid.Cell style="white-space: nowrap">{column.label} value</DataGrid.Cell>
				{/each}
			</DataGrid.Row>
		</DataGrid.Body>
	</DataGrid.Root>
</div>

<style>
	/* The table fills its box, as a list in a page does. */
	.box :global(table) {
		width: 100%;
	}
</style>

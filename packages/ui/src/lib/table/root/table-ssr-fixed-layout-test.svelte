<script lang="ts">
	import { Table } from '../index.js';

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
	<Table.Root aria-label="Patients">
		<Table.Header>
			<Table.Row>
				{#each columns as column (column.id)}
					<Table.Column id={column.id} textValue={column.label || column.id} width={column.width}>
						<Table.ColumnHeaderCell data-column={column.id} style="white-space: nowrap">
							{column.label}
						</Table.ColumnHeaderCell>
					</Table.Column>
				{/each}
			</Table.Row>
		</Table.Header>
		<Table.Body>
			<Table.Row id="row-1">
				{#each columns as column (column.id)}
					<Table.Cell style="white-space: nowrap">{column.label} value</Table.Cell>
				{/each}
			</Table.Row>
		</Table.Body>
	</Table.Root>
</div>

<style>
	/* The table fills its box, as a list in a page does. */
	.box :global(table) {
		width: 100%;
	}
</style>

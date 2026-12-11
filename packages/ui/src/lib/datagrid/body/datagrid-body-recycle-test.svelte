<script lang="ts">
	import { DataGrid } from '../index.js';

	let { recycle = true }: { recycle?: boolean } = $props();

	type DemoRow = { id: string; label: string };

	const rows: DemoRow[] = Array.from({ length: 200 }, (_, index) => ({
		id: `row-${String(index + 1).padStart(3, '0')}`,
		label: `Label ${index + 1}`
	}));
</script>

<div style="max-height: 240px; overflow: auto;">
	<DataGrid.Root aria-label="Recycled rows table">
		<DataGrid.Header>
			<DataGrid.Row>
				<DataGrid.Column id="label" rowHeader textValue="Label">
					<DataGrid.ColumnHeaderCell>Label</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
			</DataGrid.Row>
		</DataGrid.Header>

		<DataGrid.Body items={rows} virtualizer={{ rowHeight: 32, overscan: 8, recycle }}>
			{#snippet children(row)}
				<DataGrid.Row id={row.id} data-item-id={row.id}>
					<DataGrid.Cell>{row.label}</DataGrid.Cell>
				</DataGrid.Row>
			{/snippet}
		</DataGrid.Body>
	</DataGrid.Root>
</div>

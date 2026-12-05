<script lang="ts">
	import { DataGrid } from '../index.js';

	const items = Array.from({ length: 100 }, (_, index) => ({ id: `row-${index}` }));
</script>

<div data-testid="scroller" style="width: 240px; height: 200px; overflow: auto;">
	<DataGrid.Root aria-label="Pinned and positioned">
		<DataGrid.Header>
			<DataGrid.Row>
				<DataGrid.Column id="a" width={60} pin="left">
					<DataGrid.ColumnHeaderCell>A</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
				<DataGrid.Column id="c" width={400}>
					<DataGrid.ColumnHeaderCell>C</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
				<DataGrid.Column id="d" width={34} pin="right">
					<DataGrid.ColumnHeaderCell>D</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
			</DataGrid.Row>
		</DataGrid.Header>
		<DataGrid.Body {items} virtualizer={{ rowHeight: 32, overscan: 4 }}>
			{#snippet children(item)}
				<DataGrid.Row id={item.id} style="height: 32px;">
					<DataGrid.Cell data-testid="a-{item.id}">a</DataGrid.Cell>
					<DataGrid.Cell>c</DataGrid.Cell>
					<DataGrid.Cell data-testid="d-{item.id}">d</DataGrid.Cell>
				</DataGrid.Row>
			{/snippet}
		</DataGrid.Body>
	</DataGrid.Root>
</div>

<script lang="ts">
	import { DataGrid } from '../index.js';

	type Props = {
		/** The style of the element around the grid. */
		wrapper?: string;
		/** The height, in px, of the content before and after the grid, in the same scroller. */
		around?: number;
		overscan?: number;
	};
	let { wrapper = '', around = 0, overscan = 4 }: Props = $props();

	const rows = Array.from({ length: 2000 }, (_, index) => ({ id: index }));
</script>

<div data-testid="wrapper" style={wrapper}>
	<div style:height="{around}px">Before the grid</div>
	<DataGrid.Root aria-label="Long list" keyboardNavigation="row">
		<DataGrid.Header>
			<DataGrid.Row>
				<DataGrid.Column id="name">
					<DataGrid.ColumnHeaderCell>Name</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
			</DataGrid.Row>
		</DataGrid.Header>
		<DataGrid.Body items={rows} virtualizer={{ rowHeight: 32, overscan }}>
			{#snippet children(row)}
				<DataGrid.Row id={row.id} data-item-id={row.id} style="height: 32px;">
					<DataGrid.Cell>Row {row.id}</DataGrid.Cell>
				</DataGrid.Row>
			{/snippet}
		</DataGrid.Body>
	</DataGrid.Root>
	<div style:height="{around}px">After the grid</div>
</div>

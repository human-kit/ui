<script lang="ts">
	import { DataGrid } from '../index.js';
</script>

<DataGrid.Root aria-label="SSR reserved width table" ssrMinDataGridWidth={1058}>
	<DataGrid.Header>
		<DataGrid.Row>
			<DataGrid.Column id="index" textValue="#" width={48}>
				<DataGrid.ColumnHeaderCell>#</DataGrid.ColumnHeaderCell>
			</DataGrid.Column>
			<DataGrid.Column id="label" rowHeader textValue="Label" defaultWidth={350} minWidth={280}>
				<DataGrid.ColumnHeaderCell>
					<span>Label</span>
					<DataGrid.ColumnResizer />
				</DataGrid.ColumnHeaderCell>
			</DataGrid.Column>
			<DataGrid.Column id="note" textValue="Note" minWidth={200}>
				<DataGrid.ColumnHeaderCell>
					<span>Note</span>
					<DataGrid.ColumnResizer />
				</DataGrid.ColumnHeaderCell>
			</DataGrid.Column>
		</DataGrid.Row>
	</DataGrid.Header>

	<DataGrid.Body>
		<DataGrid.Row id="row-1">
			<DataGrid.Cell>1</DataGrid.Cell>
			<DataGrid.Cell>Service item</DataGrid.Cell>
			<DataGrid.Cell>Some observation</DataGrid.Cell>
		</DataGrid.Row>
	</DataGrid.Body>
</DataGrid.Root>

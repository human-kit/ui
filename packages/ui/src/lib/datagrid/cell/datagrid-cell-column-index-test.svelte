<script lang="ts">
	import { DataGrid } from '../index.js';
</script>

<DataGrid.Root aria-label="Filler row table">
	<DataGrid.Header>
		<DataGrid.Row>
			<DataGrid.Column id="a" rowHeader textValue="A">
				<DataGrid.ColumnHeaderCell>A</DataGrid.ColumnHeaderCell>
			</DataGrid.Column>
			<DataGrid.Column id="b" textValue="B">
				<DataGrid.ColumnHeaderCell>B</DataGrid.ColumnHeaderCell>
			</DataGrid.Column>
			<DataGrid.Column id="c" textValue="C">
				<DataGrid.ColumnHeaderCell>C</DataGrid.ColumnHeaderCell>
			</DataGrid.Column>
			<DataGrid.Column id="d" textValue="D">
				<DataGrid.ColumnHeaderCell>D</DataGrid.ColumnHeaderCell>
			</DataGrid.Column>
		</DataGrid.Row>
	</DataGrid.Header>
	<DataGrid.Body>
		<!-- Columns b and c are one filler cell, so the last cell is in column d, not in place 3. -->
		<DataGrid.Row id="filler-row" data-row="filler">
			<DataGrid.Cell columnIndex={0}>first</DataGrid.Cell>
			<div aria-hidden="true"></div>
			<DataGrid.Cell columnIndex={3} data-testid="last">last</DataGrid.Cell>
		</DataGrid.Row>
		<DataGrid.Row id="interactive-row" data-row="interactive">
			<DataGrid.Cell columnIndex={0}>first</DataGrid.Cell>
			<DataGrid.InteractiveCell columnIndex={3} data-testid="last-interactive">
				<button type="button">Open</button>
			</DataGrid.InteractiveCell>
		</DataGrid.Row>
		<DataGrid.Row id="plain-row" data-row="plain">
			<DataGrid.Cell>a</DataGrid.Cell>
			<DataGrid.Cell>b</DataGrid.Cell>
			<DataGrid.Cell>c</DataGrid.Cell>
			<DataGrid.Cell>d</DataGrid.Cell>
		</DataGrid.Row>
	</DataGrid.Body>
</DataGrid.Root>

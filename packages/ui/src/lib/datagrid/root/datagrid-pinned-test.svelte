<script lang="ts">
	import { DataGrid } from '../index.js';

	type DemoRow = {
		id: string;
		a: string;
		b: string;
		c: string;
		d: string;
	};

	const rows: DemoRow[] = [
		{ id: 'r1', a: 'a1', b: 'b1', c: 'c1', d: 'd1' },
		{ id: 'r2', a: 'a2', b: 'b2', c: 'c2', d: 'd2' }
	];
</script>

<div style="width: 240px; overflow: auto;">
	<DataGrid.Root aria-label="Pinned columns table">
		<DataGrid.Header>
			<DataGrid.Row>
				<DataGrid.Column id="a" width={60} pin="left">
					<DataGrid.ColumnHeaderCell data-testid="header-a">A</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
				<DataGrid.Column id="b" width={80} pin="left">
					<DataGrid.ColumnHeaderCell data-testid="header-b">B</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
				<DataGrid.Column id="c" width={400}>
					<DataGrid.ColumnHeaderCell data-testid="header-c">C</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
				<DataGrid.Column id="d" width={34} pin="right">
					<DataGrid.ColumnHeaderCell data-testid="header-d">D</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
			</DataGrid.Row>
		</DataGrid.Header>

		<DataGrid.Body>
			{#each rows as row (row.id)}
				<DataGrid.Row id={row.id}>
					<DataGrid.Cell data-testid={`cell-a-${row.id}`}>{row.a}</DataGrid.Cell>
					<DataGrid.Cell data-testid={`cell-b-${row.id}`}>{row.b}</DataGrid.Cell>
					<DataGrid.Cell data-testid={`cell-c-${row.id}`}>{row.c}</DataGrid.Cell>
					<DataGrid.Cell data-testid={`cell-d-${row.id}`}>{row.d}</DataGrid.Cell>
				</DataGrid.Row>
			{/each}
		</DataGrid.Body>
	</DataGrid.Root>
</div>

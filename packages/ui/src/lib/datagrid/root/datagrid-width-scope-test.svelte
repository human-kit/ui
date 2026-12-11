<script lang="ts">
	import { DataGrid } from '../index.js';

	// The same column ids at different widths in three tables: two side by side, and one drawn in
	// a cell of the first. Each has to keep its own.
	let { nested = true }: { nested?: boolean } = $props();
</script>

{#snippet grid(name: string, first: number, second: number, inner?: boolean)}
	<DataGrid.Root aria-label={name} data-testid={name}>
		<DataGrid.Header>
			<DataGrid.Row>
				<DataGrid.Column id="a" textValue="A" width={first}>
					<DataGrid.ColumnHeaderCell data-h={`${name}-a`}>A</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
				<DataGrid.Column id="b" textValue="B" width={second}>
					<DataGrid.ColumnHeaderCell data-h={`${name}-b`}>B</DataGrid.ColumnHeaderCell>
				</DataGrid.Column>
			</DataGrid.Row>
		</DataGrid.Header>
		<DataGrid.Body>
			<DataGrid.Row id="r1">
				<DataGrid.Cell data-c={`${name}-a`}>
					{#if inner}{@render grid('inner', 70, 90)}{:else}a{/if}
				</DataGrid.Cell>
				<DataGrid.Cell data-c={`${name}-b`}>b</DataGrid.Cell>
			</DataGrid.Row>
		</DataGrid.Body>
	</DataGrid.Root>
{/snippet}

<div style="width: 800px">
	{@render grid('left', 150, 250, nested)}
	{@render grid('right', 110, 130)}
</div>

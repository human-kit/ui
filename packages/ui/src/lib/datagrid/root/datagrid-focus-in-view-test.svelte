<script lang="ts">
	import { DataGrid } from '../index.js';

	let { dir = 'ltr' }: { dir?: 'ltr' | 'rtl' } = $props();

	const columns = Array.from({ length: 10 }, (_, index) => `c${index}`);
	const rows = Array.from({ length: 60 }, (_, index) => ({ id: index }));
	const pinOf = (column: string) =>
		column === 'c0' ? 'left' : column === 'c9' ? 'right' : undefined;
</script>

<div {dir} data-testid="scroller" style="width: 500px; height: 300px; overflow: auto;">
	<DataGrid.Root aria-label="Pinned" style="border-collapse: collapse;">
		<DataGrid.Header style="position: sticky; top: 0; z-index: 4;">
			<DataGrid.Row>
				{#each columns as column (column)}
					<DataGrid.Column id={column} width={130} pin={pinOf(column)}>
						<DataGrid.ColumnHeaderCell style="height: 40px; background: white;">
							{column}
						</DataGrid.ColumnHeaderCell>
					</DataGrid.Column>
				{/each}
			</DataGrid.Row>
		</DataGrid.Header>
		<DataGrid.Body items={rows}>
			{#snippet children(row)}
				<DataGrid.Row id={row.id}>
					{#each columns as column (column)}
						<DataGrid.Cell
							data-testid="{column}-{row.id}"
							style="height: 30px; padding: 0; background: white;"
						>
							{column}
							{row.id}
						</DataGrid.Cell>
					{/each}
				</DataGrid.Row>
			{/snippet}
		</DataGrid.Body>
	</DataGrid.Root>
</div>

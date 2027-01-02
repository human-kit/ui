<script lang="ts">
	import { Table } from '../index.js';

	let { dir = 'ltr' }: { dir?: 'ltr' | 'rtl' } = $props();

	const columns = Array.from({ length: 10 }, (_, index) => `c${index}`);
	const rows = Array.from({ length: 60 }, (_, index) => ({ id: index }));
	const pinOf = (column: string) =>
		column === 'c0' ? 'left' : column === 'c9' ? 'right' : undefined;
</script>

<div {dir} data-testid="scroller" style="width: 500px; height: 300px; overflow: auto;">
	<Table.Root aria-label="Pinned" style="border-collapse: collapse;">
		<Table.Header style="position: sticky; top: 0; z-index: 4;">
			<Table.Row>
				{#each columns as column (column)}
					<Table.Column id={column} width={130} pin={pinOf(column)}>
						<Table.ColumnHeaderCell style="height: 40px; background: white;">
							{column}
						</Table.ColumnHeaderCell>
					</Table.Column>
				{/each}
			</Table.Row>
		</Table.Header>
		<Table.Body items={rows}>
			{#snippet children(row)}
				<Table.Row id={row.id}>
					{#each columns as column (column)}
						<Table.Cell
							data-testid="{column}-{row.id}"
							style="height: 30px; padding: 0; background: white;"
						>
							{column}
							{row.id}
						</Table.Cell>
					{/each}
				</Table.Row>
			{/snippet}
		</Table.Body>
	</Table.Root>
</div>

<script lang="ts">
	import { DataGrid } from '../index.js';

	let filter = $state('');
	let opened = $state(0);
	const rows = $derived(
		['ana', 'boris', 'clara'].map((id) => ({ id })).filter((row) => row.id.includes(filter))
	);
</script>

<DataGrid.Root aria-label="Filtered list">
	<DataGrid.Header>
		<DataGrid.Row>
			<DataGrid.Column id="name">
				<DataGrid.ColumnHeaderCell data-testid="header-name">Name</DataGrid.ColumnHeaderCell>
			</DataGrid.Column>
			<DataGrid.Column id="city">
				<DataGrid.ColumnHeaderCell data-testid="header-city">
					<input aria-label="Filter" data-testid="filter" bind:value={filter} />
					<button type="button" data-testid="options" onclick={() => (opened += 1)}>Options</button>
					<button
						type="button"
						data-testid="menu"
						onkeydown={(event) => event.key === 'ArrowDown' && event.preventDefault()}
					>
						Menu
					</button>
				</DataGrid.ColumnHeaderCell>
			</DataGrid.Column>
			<DataGrid.Column id="zip">
				<DataGrid.ColumnHeaderCell data-testid="header-zip">Zip</DataGrid.ColumnHeaderCell>
			</DataGrid.Column>
		</DataGrid.Row>
	</DataGrid.Header>
	<DataGrid.Body items={rows}>
		{#snippet children(row)}
			<DataGrid.Row id={row.id}>
				{#each ['name', 'city', 'zip'] as column (column)}
					<DataGrid.Cell data-testid="{row.id}-{column}">{row.id}</DataGrid.Cell>
				{/each}
			</DataGrid.Row>
		{/snippet}
	</DataGrid.Body>
</DataGrid.Root>
<output data-testid="opened">{opened}</output>

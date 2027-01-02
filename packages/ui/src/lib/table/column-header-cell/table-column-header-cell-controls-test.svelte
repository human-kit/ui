<script lang="ts">
	import { Table } from '../index.js';

	let filter = $state('');
	let opened = $state(0);
	const rows = $derived(
		['ana', 'boris', 'clara'].map((id) => ({ id })).filter((row) => row.id.includes(filter))
	);
</script>

<Table.Root aria-label="Filtered list">
	<Table.Header>
		<Table.Row>
			<Table.Column id="name">
				<Table.ColumnHeaderCell data-testid="header-name">Name</Table.ColumnHeaderCell>
			</Table.Column>
			<Table.Column id="city">
				<Table.ColumnHeaderCell data-testid="header-city">
					<input aria-label="Filter" data-testid="filter" bind:value={filter} />
					<button type="button" data-testid="options" onclick={() => (opened += 1)}>Options</button>
					<button
						type="button"
						data-testid="menu"
						onkeydown={(event) => event.key === 'ArrowDown' && event.preventDefault()}
					>
						Menu
					</button>
				</Table.ColumnHeaderCell>
			</Table.Column>
			<Table.Column id="zip">
				<Table.ColumnHeaderCell data-testid="header-zip">Zip</Table.ColumnHeaderCell>
			</Table.Column>
		</Table.Row>
	</Table.Header>
	<Table.Body items={rows}>
		{#snippet children(row)}
			<Table.Row id={row.id}>
				{#each ['name', 'city', 'zip'] as column (column)}
					<Table.Cell data-testid="{row.id}-{column}">{row.id}</Table.Cell>
				{/each}
			</Table.Row>
		{/snippet}
	</Table.Body>
</Table.Root>
<output data-testid="opened">{opened}</output>

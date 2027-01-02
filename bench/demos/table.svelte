<script>
	import { Table } from '@human-kit/ui/table';
	import { rows } from './data.js';

	let { tick = 0 } = $props();
</script>

<Table.Root aria-label="Orders {tick}" selectionMode="single">
	<Table.Header>
		<Table.Row>
			<Table.Column id="name" textValue="Name" rowHeader>
				<Table.ColumnHeaderCell>Name</Table.ColumnHeaderCell>
			</Table.Column>
			<Table.Column id="city" textValue="City">
				<Table.ColumnHeaderCell>City</Table.ColumnHeaderCell>
			</Table.Column>
			<Table.Column id="amount" textValue="Amount">
				<Table.ColumnHeaderCell>Amount</Table.ColumnHeaderCell>
			</Table.Column>
		</Table.Row>
	</Table.Header>
	<Table.Body>
		{#each rows as row (row.id)}
			<Table.Row id={row.id}>
				<Table.Cell>{row.name}</Table.Cell>
				<Table.Cell>{row.city}</Table.Cell>
				<Table.Cell>{row.amount + tick}</Table.Cell>
			</Table.Row>
		{/each}
	</Table.Body>
</Table.Root>

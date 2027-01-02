<script>
	import { TransferList } from '@human-kit/ui/transfer-list';

	let { tick = 0 } = $props();
	const columns = ['Name', 'Email', 'Role', 'Team', 'Status', 'Created', 'Updated'].map((name) => ({
		id: name.toLowerCase(),
		name
	}));
	let value = $state(['name', 'email']);
</script>

<TransferList.Root items={columns} bind:value>
	<TransferList.Source label="Available {tick}">
		{#snippet children(column)}
			<TransferList.Item item={column}>{column.name}</TransferList.Item>
		{/snippet}
	</TransferList.Source>
	<TransferList.MoveSelected to="target">→</TransferList.MoveSelected>
	<TransferList.MoveAll to="target">⇥</TransferList.MoveAll>
	<TransferList.MoveAll to="source">⇤</TransferList.MoveAll>
	<TransferList.MoveSelected to="source">←</TransferList.MoveSelected>
	<TransferList.Target label="Selected">
		{#snippet children(column)}
			<TransferList.Item item={column}>{column.name}</TransferList.Item>
		{/snippet}
	</TransferList.Target>
	<TransferList.Status />
</TransferList.Root>

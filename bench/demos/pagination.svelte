<script>
	import { Pagination } from '@human-kit/ui/pagination';

	let { tick = 0 } = $props();
</script>

<Pagination.Root count={20 + (tick % 5)} siblings={1}>
	<Pagination.Previous>Previous</Pagination.Previous>
	<Pagination.List>
		{#snippet children(place)}
			<Pagination.Item {place} />
		{/snippet}
	</Pagination.List>
	<Pagination.Next>Next</Pagination.Next>
</Pagination.Root>

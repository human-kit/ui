<!-- A root that gets all of its props from one spread, with no binding. -->
<script lang="ts">
	import { Pagination } from '../index.js';
	import type { PaginationRootProps } from '../index.js';

	let props: Omit<PaginationRootProps, 'children'> = $props();
</script>

<Pagination.Root {...props}>
	{#snippet children({ page, pageSize, setPageSize })}
		<Pagination.Next>›</Pagination.Next>
		<output data-testid="state">{page} of {pageSize}</output>
		<button data-testid="size" onclick={() => setPageSize(20)}>20 for each page</button>
	{/snippet}
</Pagination.Root>

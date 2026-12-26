<script lang="ts">
	import LocaleProvider from '../../locale-provider/index.js';
	import { Pagination } from '../index.js';
	import type { PaginationRootProps } from '../index.js';

	let {
		locale = 'en-US',
		page = $bindable(),
		pageSize = $bindable(),
		plain = false,
		...props
	}: Omit<PaginationRootProps, 'children'> & { locale?: string; plain?: boolean } = $props();
</script>

<LocaleProvider {locale}>
	<Pagination.Root {...props} bind:page bind:pageSize data-testid="root">
		{#snippet children({ from, to, setPageSize })}
			<Pagination.First>«</Pagination.First>
			<Pagination.Previous>‹</Pagination.Previous>
			{#if plain}
				<Pagination.List data-testid="list" />
			{:else}
				<Pagination.List data-testid="list" style="display: flex">
					{#snippet children(place)}
						<Pagination.Item
							{place}
							style="display: inline-block; min-width: 40px; min-height: 40px"
						/>
					{/snippet}
				</Pagination.List>
			{/if}
			<Pagination.Next>›</Pagination.Next>
			<Pagination.Last>»</Pagination.Last>
			<Pagination.Status data-testid="status" />
			<output data-testid="range">{from}-{to}</output>
			<button data-testid="size" onclick={() => setPageSize(25)}>25 for each page</button>
		{/snippet}
	</Pagination.Root>
</LocaleProvider>

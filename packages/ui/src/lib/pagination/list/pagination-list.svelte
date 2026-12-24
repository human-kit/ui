<script lang="ts">
	import PaginationItem from '../item/pagination-item.svelte';
	import { usePagination } from '../root/context.js';
	import type { PaginationListProps } from '../types.js';

	/**
	 * Pagination.List — the places of the row: page numbers, and gaps.
	 *
	 * It shows nothing when the number of pages is not known.
	 */
	let {
		children,
		class: className,
		element = $bindable(),
		...props
	}: PaginationListProps = $props();

	const pagination = usePagination('List');
</script>

{#if pagination.places.length}
	<!-- `role`: Safari takes the list role away from a list with no markers. -->
	<ul role="list" {...props} bind:this={element} class={className} data-pagination-list="true">
		{#each pagination.places as place (place)}
			<li>
				{#if children}{@render children(place)}{:else}<PaginationItem {place} />{/if}
			</li>
		{/each}
	</ul>
{/if}

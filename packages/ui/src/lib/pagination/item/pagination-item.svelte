<script lang="ts">
	import { PAGINATION_PAGE } from '../../internal/localized-strings.js';
	import { usePagination } from '../root/context.js';
	import PaginationControl from '../root/pagination-control.svelte';
	import type { PaginationItemProps } from '../types.js';

	/** Pagination.Item — a page number, or a gap. The current page has `aria-current="page"`. */
	let {
		place,
		children,
		class: className,
		element = $bindable(),
		...props
	}: PaginationItemProps = $props();

	const pagination = usePagination('Item');
</script>

{#if typeof place === 'number'}
	{@const current = place === pagination.page}
	<PaginationControl
		aria-label={pagination.text(PAGINATION_PAGE, { page: place })}
		{...props}
		bind:element
		to={place}
		class={className}
		aria-current={current ? 'page' : undefined}
		data-pagination-item="true"
		data-current={current || undefined}
	>
		{#if children}{@render children()}{:else}{pagination.number(place)}{/if}
	</PaginationControl>
{:else}
	<span
		bind:this={element}
		class={className}
		aria-hidden="true"
		data-pagination-item="true"
		data-gap="true"
	>
		{#if children}{@render children()}{:else}…{/if}
	</span>
{/if}

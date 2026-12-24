<script lang="ts">
	import { PAGINATION_PAGE, PAGINATION_STATUS } from '../../internal/localized-strings.js';
	import { usePagination } from '../root/context.js';
	import type { PaginationStatusProps } from '../types.js';

	/**
	 * Pagination.Status — "Page 2 of 10".
	 *
	 * It is a polite live region: the focus stays on the button that the user pressed, and this
	 * text says where that button brought them.
	 */
	let {
		children,
		class: className,
		element = $bindable(),
		...props
	}: PaginationStatusProps = $props();

	const pagination = usePagination('Status');
</script>

<span
	aria-live="polite"
	aria-atomic="true"
	{...props}
	bind:this={element}
	class={className}
	data-pagination-status="true"
>
	{#if children}
		{@render children(pagination)}
	{:else if pagination.count === undefined}
		{pagination.text(PAGINATION_PAGE, { page: pagination.page })}
	{:else}
		{pagination.text(PAGINATION_STATUS, {
			page: pagination.page,
			count: Math.max(1, pagination.count)
		})}
	{/if}
</span>

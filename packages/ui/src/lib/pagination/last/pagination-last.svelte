<script lang="ts">
	import { PAGINATION_LAST } from '../../internal/localized-strings.js';
	import { usePagination } from '../root/context.js';
	import PaginationControl from '../root/pagination-control.svelte';
	import type { PaginationStepProps } from '../types.js';

	/** Pagination.Last — goes to the last page. It is disabled when the number of pages is not known. */
	let { disabled = false, element = $bindable(), ...props }: PaginationStepProps = $props();

	const pagination = usePagination('Last');
</script>

<PaginationControl
	aria-label={pagination.text(PAGINATION_LAST)}
	{...props}
	bind:element
	to={pagination.count ?? pagination.page}
	disabled={disabled || !pagination.count || !pagination.hasNext}
	data-pagination-last="true"
/>

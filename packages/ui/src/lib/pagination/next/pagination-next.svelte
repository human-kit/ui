<script lang="ts">
	import { CALENDAR_NEXT_PAGE } from '../../internal/localized-strings.js';
	import { usePagination } from '../root/context.js';
	import PaginationControl from '../root/pagination-control.svelte';
	import type { PaginationStepProps } from '../types.js';

	/** Pagination.Next — goes one page forward. At the last page it is disabled, and it stays in its place. */
	let { disabled = false, element = $bindable(), ...props }: PaginationStepProps = $props();

	const pagination = usePagination('Next');
</script>

<PaginationControl
	aria-label={pagination.text(CALENDAR_NEXT_PAGE)}
	{...props}
	bind:element
	to={pagination.page + 1}
	disabled={disabled || !pagination.hasNext}
	rel="next"
	data-pagination-next="true"
/>

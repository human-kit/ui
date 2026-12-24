<script lang="ts">
	import { CALENDAR_PREVIOUS_PAGE } from '../../internal/localized-strings.js';
	import { usePagination } from '../root/context.js';
	import PaginationControl from '../root/pagination-control.svelte';
	import type { PaginationStepProps } from '../types.js';

	/** Pagination.Previous — goes one page back. At the first page it is disabled, and it stays in its place. */
	let { disabled = false, element = $bindable(), ...props }: PaginationStepProps = $props();

	const pagination = usePagination('Previous');
</script>

<PaginationControl
	aria-label={pagination.text(CALENDAR_PREVIOUS_PAGE)}
	{...props}
	bind:element
	to={pagination.page - 1}
	disabled={disabled || !pagination.hasPrevious}
	rel="prev"
	data-pagination-previous="true"
/>

<script lang="ts">
	import { PAGINATION_FIRST } from '../../internal/localized-strings.js';
	import { usePagination } from '../root/context.js';
	import PaginationControl from '../root/pagination-control.svelte';
	import type { PaginationStepProps } from '../types.js';

	/** Pagination.First — goes to the first page. */
	let { disabled = false, element = $bindable(), ...props }: PaginationStepProps = $props();

	const pagination = usePagination('First');
</script>

<PaginationControl
	aria-label={pagination.text(PAGINATION_FIRST)}
	{...props}
	bind:element
	to={1}
	disabled={disabled || !pagination.hasPrevious}
	data-pagination-first="true"
/>

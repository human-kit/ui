<script lang="ts">
	import { useDataGridContext, useDataGridSectionContext } from '../root/context.svelte.js';
	import type { DataGridEmptyStateProps } from '../types.js';

	let { children, class: className = '' }: DataGridEmptyStateProps = $props();

	const table = useDataGridContext();
	const section = useDataGridSectionContext();
	if (section.section !== 'body') {
		throw new Error('`DataGrid.EmptyState` must be used inside `DataGrid.Body`.');
	}

	const isVisible = $derived.by(() => {
		void table.layoutEpoch;
		return table.getLogicalBodyRowCount() === 0;
	});
	const columnCount = $derived.by(() => {
		void table.layoutEpoch;
		return Math.max(table.getVisibleColumnCount(), 1);
	});
</script>

{#if isVisible}
	<div role="row" data-empty class={className} style:display="flex">
		<div
			role="gridcell"
			aria-colspan={columnCount}
			aria-disabled="true"
			style:flex="1 1 0%"
			style:min-width="0"
		>
			{#if children}
				{@render children()}
			{/if}
		</div>
	</div>
{/if}

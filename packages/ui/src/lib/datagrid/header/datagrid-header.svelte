<script lang="ts">
	import { setDataGridSectionContext } from '../root/context.svelte.js';
	import type { DataGridHeaderProps } from '../types.js';

	let { children, class: className = '', ...restProps }: DataGridHeaderProps = $props();
	setDataGridSectionContext({ section: 'header' });
</script>

<div role="rowgroup" class={className} data-datagrid-header {...restProps}>
	{#if children}
		{@render children()}
	{/if}
</div>

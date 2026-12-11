<script lang="ts">
	import { setDataGridSectionContext } from '../root/context.svelte.js';
	import type { DataGridFooterProps } from '../types.js';

	let { children, class: className = '', ...restProps }: DataGridFooterProps = $props();
	setDataGridSectionContext({ section: 'footer' });
</script>

<div role="none" class={className} data-datagrid-footer {...restProps}>
	{#if children}
		{@render children()}
	{/if}
</div>

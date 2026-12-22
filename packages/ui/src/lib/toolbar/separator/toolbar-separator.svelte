<script lang="ts">
	import Separator from '../../separator/separator.svelte';
	import { useToolbarContext } from '../root/context.js';
	import type { ToolbarSeparatorProps } from '../types.js';

	/**
	 * Toolbar.Separator — a line between two sets of controls. It is a `Separator` that crosses the
	 * toolbar: vertical in a horizontal toolbar, and horizontal in a vertical one.
	 */
	let { element = $bindable<HTMLDivElement | null>(null), ...props }: ToolbarSeparatorProps =
		$props();

	const toolbar = useToolbarContext('Toolbar.Separator');
</script>

<Separator
	{...props}
	bind:element
	orientation={toolbar.orientation === 'horizontal' ? 'vertical' : 'horizontal'}
	data-toolbar-separator="true"
/>

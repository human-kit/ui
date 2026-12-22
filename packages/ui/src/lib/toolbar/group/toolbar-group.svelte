<script lang="ts">
	import { useToolbarContext } from '../root/context.js';
	import type { ToolbarGroupProps } from '../types.js';

	/**
	 * Toolbar.Group — a set of related controls in the toolbar (role="group"). Give it a name with
	 * `aria-label`: a screen reader reads the name when the focus enters the group.
	 */
	let {
		disabled = false,
		children,
		class: className,
		element = $bindable<HTMLDivElement | null>(null),
		...restProps
	}: ToolbarGroupProps = $props();

	const toolbar = useToolbarContext('Toolbar.Group');

	$effect(() => {
		void disabled;
		toolbar.sync();
	});
</script>

<div
	{...restProps}
	bind:this={element}
	role="group"
	aria-disabled={disabled || undefined}
	class={className}
	data-toolbar-group="true"
	data-orientation={toolbar.orientation}
	data-disabled={disabled || undefined}
>
	{@render children?.()}
</div>

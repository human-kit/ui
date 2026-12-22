<script lang="ts">
	import type { ToolbarRootProps } from '../types.js';
	import { setToolbarContext } from './context.js';
	import { createRovingFocus, type RovingFocus } from './roving-focus.js';

	/**
	 * Toolbar.Root — a set of controls behind one tab stop (role="toolbar").
	 *
	 * Put the controls in it as they are: a button, a toggle, a toggle group, a link, a field, or
	 * the trigger of a menu, a select, a popover or a tooltip. The arrow keys move the focus
	 * between them, and `Tab` leaves the toolbar.
	 */
	let {
		orientation = 'horizontal',
		loop = true,
		disabled = false,
		children,
		class: className,
		element = $bindable<HTMLDivElement | null>(null),
		...restProps
	}: ToolbarRootProps = $props();

	let node: HTMLDivElement | null = null;
	let roving: RovingFocus | null = null;

	setToolbarContext({
		get orientation() {
			return orientation;
		},
		sync: () => roving?.sync()
	});

	$effect(() => {
		if (!node) return;
		element = node;
		roving = createRovingFocus(node, { orientation: () => orientation, loop: () => loop });
		return () => {
			roving?.destroy();
			roving = null;
			element = null;
		};
	});

	$effect(() => {
		void disabled;
		roving?.sync();
	});
</script>

<div
	{...restProps}
	bind:this={node}
	role="toolbar"
	aria-orientation={orientation}
	aria-disabled={disabled || undefined}
	class={className}
	data-toolbar-root="true"
	data-orientation={orientation}
	data-disabled={disabled || undefined}
>
	{@render children?.()}
</div>

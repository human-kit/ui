<script lang="ts">
	import { createTriggerInteraction } from '../../primitives/trigger-interaction.svelte.js';
	import { useCollapsibleContext } from '../root/context.js';
	import type { CollapsibleTriggerProps } from '../types.js';

	let {
		children,
		class: className = '',
		element = $bindable<HTMLButtonElement | null>(null),
		...restProps
	}: CollapsibleTriggerProps = $props();

	const collapsible = useCollapsibleContext();

	const interaction = createTriggerInteraction({
		disabled: () => collapsible.isDisabled,
		element: () => element,
		external: () => ({ ...restProps, onclick: handleClick })
	});

	function handleClick(event: MouseEvent & { currentTarget: EventTarget & HTMLButtonElement }) {
		if (collapsible.isDisabled) {
			event.preventDefault();
			restProps.onclick?.(event);
			return;
		}

		collapsible.toggle();
		restProps.onclick?.(event);
	}
</script>

<button
	{...restProps}
	{...interaction.handlers}
	bind:this={element}
	id={collapsible.triggerId}
	type="button"
	disabled={collapsible.isDisabled}
	aria-expanded={collapsible.isOpen}
	aria-controls={collapsible.panelId}
	class={className}
	data-button-root="true"
	data-collapsible-trigger="true"
	data-open={collapsible.isOpen || undefined}
	data-disabled={collapsible.isDisabled || undefined}
	data-hovered={interaction.hovered || undefined}
	data-pressed={interaction.pressed || undefined}
	data-focused={interaction.focused || undefined}
	data-focus-visible={interaction.focusVisible || undefined}
>
	{@render children?.()}
</button>

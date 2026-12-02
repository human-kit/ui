<script lang="ts">
	import {
		ButtonInteraction,
		FOCUSED,
		FOCUS_VISIBLE,
		HOVERED,
		PRESSED,
		forwardButtonEvent
	} from '../../primitives/button-interaction.svelte.js';
	import { useCollapsibleContext } from '../root/context.js';
	import type { CollapsibleTriggerProps } from '../types.js';

	let {
		children,
		class: className = '',
		element = $bindable<HTMLButtonElement | null>(null),
		...restProps
	}: CollapsibleTriggerProps = $props();

	const collapsible = useCollapsibleContext();

	// The hover, press and focus state of a `Button.Root`, without its component.
	const interaction = new ButtonInteraction();

	function handleEvent(event: Event) {
		interaction.update(event, collapsible.isDisabled, handleEvent);
		if (event.type === 'click' && !event.defaultPrevented) collapsible.toggle();
		forwardButtonEvent(restProps, event);
	}
</script>

<button
	{...restProps}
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
	data-hovered={((interaction.flags & HOVERED) !== 0 && !collapsible.isDisabled) || undefined}
	data-pressed={((interaction.flags & PRESSED) !== 0 && !collapsible.isDisabled) || undefined}
	data-focused={(interaction.flags & FOCUSED) !== 0 || undefined}
	data-focus-visible={((interaction.flags & FOCUS_VISIBLE) !== 0 && !collapsible.isDisabled) ||
		undefined}
	onclick={handleEvent}
	onkeydown={handleEvent}
	onkeyup={handleEvent}
	onpointerdown={handleEvent}
	onpointerup={handleEvent}
	onpointerover={handleEvent}
	onpointerout={handleEvent}
	onmousedown={handleEvent}
	onmouseup={handleEvent}
	onfocusin={handleEvent}
	onfocusout={handleEvent}
>
	{@render children?.()}
</button>

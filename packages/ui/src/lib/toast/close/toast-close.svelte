<script lang="ts">
	import {
		ButtonInteraction,
		FOCUSED,
		FOCUS_VISIBLE,
		HOVERED,
		PRESSED,
		forwardButtonEvent
	} from '../../primitives/button-interaction.svelte.js';
	import { SWIPE_IGNORE_ATTRIBUTE } from '../../primitives/swipe-gesture.js';
	import { useToastContext } from '../root/context.js';
	import type { ToastCloseProps } from '../types.js';

	/**
	 * Toast.Close — a button that closes the toast.
	 *
	 * Put it outside `Toast.Content`, thus the announcement of the toast does not read it. Give
	 * it a name, in its text or in `aria-label`. A swipe never starts on it.
	 */
	let {
		children,
		class: className = '',
		element = $bindable<HTMLButtonElement | null>(null),
		...restProps
	}: ToastCloseProps = $props();

	const ctx = useToastContext('Toast.Close');
	const swipeIgnore = { [SWIPE_IGNORE_ATTRIBUTE]: '' };
	// The hover, press and focus state of a `Button.Root`, without its component: a toast mounts
	// and leaves often, and the pending state and announcements of the full button never apply.
	const interaction = new ButtonInteraction();

	function handleEvent(event: Event) {
		interaction.update(event, !!restProps.disabled, handleEvent);
		// The handler of the consumer runs first, and can prevent the press.
		forwardButtonEvent(restProps, event);
		if (event.type === 'click' && !event.defaultPrevented) ctx.close();
	}
</script>

<button
	{...restProps}
	{...swipeIgnore}
	bind:this={element}
	type="button"
	class={className}
	data-button-root="true"
	data-toast-close="true"
	data-disabled={restProps.disabled || undefined}
	data-hovered={((interaction.flags & HOVERED) !== 0 && !restProps.disabled) || undefined}
	data-pressed={((interaction.flags & PRESSED) !== 0 && !restProps.disabled) || undefined}
	data-focused={(interaction.flags & FOCUSED) !== 0 || undefined}
	data-focus-visible={((interaction.flags & FOCUS_VISIBLE) !== 0 && !restProps.disabled) ||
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

<script lang="ts">
	import { createPresence } from '../../primitives/presence.svelte.js';
	import { followPress, pressable } from '../../primitives/press.js';
	import { useMessageListContext } from '../root/context.js';
	import type { MessageListScrollToLatestProps } from '../types.js';

	/**
	 * MessageList.ScrollToLatest — a button that scrolls to the latest message.
	 *
	 * It is in the page only while the list does not follow the latest message, and until its exit
	 * animation ends. When it goes and it has the focus, the focus goes to the viewport.
	 */
	let {
		children,
		onclick,
		element = $bindable(),
		...restProps
	}: MessageListScrollToLatestProps = $props();

	const list = useMessageListContext('MessageList.ScrollToLatest');

	// Not `element`: a prop that nothing binds loses its value when a spread of the parent changes.
	let node = $state.raw<HTMLButtonElement | null>(null);

	const presence = createPresence(
		() => !list.atBottom,
		() => node
	);

	// The number stays while the button leaves: a text that changes then draws the eye.
	let last = 0;
	const unread = $derived(list.atBottom ? last : (last = list.unread));

	// Before the button leaves: a focus in an inert or a removed element goes to the body.
	$effect.pre(() => {
		if (!list.atBottom || !node || node.ownerDocument.activeElement !== node) return;
		list.viewport?.focus({ preventScroll: true });
	});

	function handleClick(event: MouseEvent & { currentTarget: EventTarget & HTMLButtonElement }) {
		onclick?.(event);
		if (!event.defaultPrevented) list.scrollToLatest();
	}
</script>

{#if presence.isMounted}
	<button
		{...restProps}
		bind:this={() => node, (next) => (element = node = next)}
		use:pressable={followPress}
		type="button"
		onclick={handleClick}
		data-message-list-scroll-to-latest="true"
		inert={list.atBottom || undefined}
		data-unread={unread || undefined}
		data-entering={presence.isEntering || undefined}
		data-exiting={presence.isExiting || undefined}
		data-starting-style={presence.isStarting || undefined}
		data-ending-style={presence.isExiting || undefined}>{@render children?.({ unread })}</button
	>
{/if}

<script lang="ts">
	import { useMessageListContext } from '../root/context.js';
	import type { MessageListScrollToLatestProps } from '../types.js';

	/**
	 * MessageList.ScrollToLatest — a button that scrolls to the latest message.
	 *
	 * It is in the page only while the list does not follow the latest message. When it goes and it
	 * has the focus, the focus goes to the viewport.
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

	// Before the button goes from the page: a focus in a removed element goes to the body.
	$effect.pre(() => {
		if (!list.atBottom || !node || node.ownerDocument.activeElement !== node) return;
		list.viewport?.focus({ preventScroll: true });
	});

	function handleClick(event: MouseEvent & { currentTarget: EventTarget & HTMLButtonElement }) {
		onclick?.(event);
		if (!event.defaultPrevented) list.scrollToLatest();
	}
</script>

{#if !list.atBottom}
	<button
		{...restProps}
		bind:this={() => node, (next) => (element = node = next)}
		type="button"
		onclick={handleClick}
		data-message-list-scroll-to-latest="true"
		data-unread={list.unread || undefined}>{@render children?.({ unread: list.unread })}</button
	>
{/if}

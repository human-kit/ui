<script lang="ts">
	import { shouldShowFocusVisible } from '../../primitives/input-modality.js';
	import { followFocusVisible } from '../../primitives/focus-visible.svelte.js';
	import { useMessageListRow } from '../root/context.js';
	import type { MessageListItemProps } from '../types.js';

	/**
	 * MessageList.Item — a message.
	 *
	 * It is an `<article>` of the feed, with its position. The keyboard moves the focus to it, and
	 * it is not a tab stop: the controls in the message are.
	 */
	let {
		children,
		element = $bindable(),
		onfocus,
		onblur,
		...restProps
	}: MessageListItemProps = $props();

	const row = useMessageListRow('MessageList.Item');

	let focused = $state.raw(false);
	let focusVisible = $state.raw(false);
	let stopFocusVisible: (() => void) | undefined;
</script>

<article
	tabindex="-1"
	aria-posinset={row.index + 1}
	aria-setsize={row.count}
	{...restProps}
	bind:this={element}
	data-message-list-item="true"
	data-own={row.own || undefined}
	data-streaming={row.streaming || undefined}
	data-entering={row.entering || undefined}
	data-starting-style={row.starting || undefined}
	data-focused={focused || undefined}
	data-focus-visible={(focused && focusVisible) || undefined}
	onfocus={(event) => {
		focused = true;
		focusVisible = shouldShowFocusVisible(event.currentTarget);
		stopFocusVisible?.();
		stopFocusVisible = followFocusVisible(event.currentTarget, (next) => (focusVisible = next));
		onfocus?.(event);
	}}
	onblur={(event) => {
		focused = false;
		stopFocusVisible?.();
		onblur?.(event);
	}}
>
	{@render children?.()}
</article>

<script lang="ts">
	import type { MessageListRootProps } from '../types.js';
	import { setMessageListContext } from './context.js';
	import { MessageListState } from './state.svelte.js';

	/**
	 * MessageList.Root — a chat transcript.
	 *
	 * It holds the state for the parts. It is `position: relative`, thus the button that scrolls to
	 * the latest message can float over the viewport.
	 */
	let {
		children,
		style = '',
		element = $bindable(),
		context = $bindable(),
		...restProps
	}: MessageListRootProps = $props();

	const list = new MessageListState();
	setMessageListContext(list);
	context = list;
</script>

<div
	{...restProps}
	bind:this={element}
	style="position: relative; {style}"
	data-message-list-root="true"
	data-at-bottom={list.atBottom || undefined}
>
	{@render children?.()}
</div>

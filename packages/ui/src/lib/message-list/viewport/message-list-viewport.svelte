<script lang="ts" generics="T">
	import { untrack } from 'svelte';
	import { useMessageListContext } from '../root/context.js';
	import type { MessageListOptions } from '../root/state.svelte.js';
	import type { MessageListViewportProps } from '../types.js';
	import MessageListRow from './message-list-row.svelte';

	/**
	 * MessageList.Viewport — the element that scrolls, and the messages in it.
	 *
	 * It is a `role="feed"`: a list of articles that grows at its two ends. It is not a
	 * `role="log"`, because a log is a live region. A screen reader would then read each word of an
	 * answer that streams, and each old message that comes into the page with a scroll.
	 */
	let {
		items,
		children,
		getItemKey,
		isOwn,
		anchor,
		streaming = false,
		getAnnouncement,
		onReachStart,
		onAtBottomChange,
		threshold,
		estimatedHeight,
		overscan,
		virtualized,
		header,
		contentClass,
		style = '',
		element = $bindable(),
		onkeydown,
		onfocusin,
		onfocusout,
		...restProps
	}: MessageListViewportProps<T> = $props();

	const list = useMessageListContext('MessageList.Viewport');
	// Getters: the state reads the current value on each use, and it holds no copy.
	const options = {
		get items() {
			return items;
		},
		get getItemKey() {
			return getItemKey;
		},
		get isOwn() {
			return isOwn;
		},
		get anchor() {
			return anchor;
		},
		get streaming() {
			return streaming;
		},
		get getAnnouncement() {
			return getAnnouncement;
		},
		get onReachStart() {
			return onReachStart;
		},
		get onAtBottomChange() {
			return onAtBottomChange;
		},
		get threshold() {
			return threshold;
		},
		get estimatedHeight() {
			return estimatedHeight;
		},
		get overscan() {
			return overscan;
		},
		get virtualized() {
			return virtualized;
		}
	};
	list.options = options as MessageListOptions;

	const view = $derived(list.view(items));
	const rendered = $derived(view.indexes.map((index) => items[index]));

	// The user can get to the start before the older messages come. The next step of the wheel would
	// then scroll the page, and take the list away from the pointer.
	const contain = $derived(list.loading && onReachStart ? 'overscroll-behavior: contain; ' : '');

	let tail: HTMLElement;
	// Not `element`: a prop that nothing binds loses its value when a spread of the parent changes.
	let node = $state.raw<HTMLDivElement | null>(null);

	$effect(() => {
		const viewport = node;
		if (viewport) return untrack(() => list.connect(viewport, tail));
	});
	// After each render of the rows, and at the end of a stream.
	$effect(() => {
		void view;
		void streaming;
		untrack(() => list.settle());
	});
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
	role="feed"
	tabindex="0"
	{...restProps}
	bind:this={() => node, (next) => (element = node = next)}
	style="display: flex; flex-direction: column-reverse; overflow: hidden auto; overflow-anchor: none; {contain}{style}"
	data-message-list-viewport="true"
	data-at-bottom={list.atBottom || undefined}
	data-streaming={streaming || undefined}
	onkeydown={(event) => {
		onkeydown?.(event);
		list.onKeydown(event);
	}}
	onfocusin={(event) => {
		onfocusin?.(event);
		list.focusChanged(event.target);
	}}
	onfocusout={(event) => {
		onfocusout?.(event);
		list.focusChanged(event.relatedTarget);
	}}
>
	<!-- The auto margin puts a short transcript at the top. -->
	<div
		class={contentClass}
		style="flex: none; margin-bottom: auto"
		data-message-list-content="true"
	>
		{@render header?.()}
		{#each rendered as item, i (list.keyOf(item))}
			<MessageListRow
				{list}
				{item}
				index={view.indexes[i]}
				space={view.spaces[i]}
				count={items.length}
				{streaming}
				{children}
			/>
		{/each}
		<div bind:this={tail}></div>
	</div>
</div>

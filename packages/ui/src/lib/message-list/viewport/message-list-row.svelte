<script lang="ts" generics="T">
	import { untrack, type Snippet } from 'svelte';
	import { setMessageListRow } from '../root/context.js';
	import type { MessageListState } from '../root/state.svelte.js';

	/**
	 * The element that the list measures, one for each message in the page. It holds all that the
	 * snippet of the consumer renders, such as a date before the message.
	 */
	type Props = {
		list: MessageListState;
		item: T;
		index: number;
		/** The empty space before the row, for the messages that are not in the page. */
		space: number;
		count: number;
		streaming: boolean;
		children: Snippet<[item: T, index: number]>;
	};
	let { list, item, index, space, count, streaming, children }: Props = $props();

	let element: HTMLElement;
	const own = $derived(list.isOwn(item));
	let starting = $state.raw(untrack(() => list.arrives(index)));
	let entering = $state.raw(untrack(() => starting));
	const row = {
		get index() {
			return index;
		},
		get count() {
			return count;
		},
		get own() {
			return own;
		},
		get streaming() {
			return streaming && index === count - 1;
		},
		get starting() {
			return starting;
		},
		set starting(next) {
			starting = next;
		},
		get entering() {
			return entering;
		},
		set entering(next) {
			entering = next;
		}
	};
	setMessageListRow(row);
	$effect(() => list.connectRow(element, row));
</script>

<!-- `flow-root`: the margins of the content are a part of the measured height. -->
<div
	bind:this={element}
	data-message-list-row="true"
	style="display: flow-root{space ? `; margin-top: ${space}px` : ''}"
>
	{@render children(item, index)}
</div>

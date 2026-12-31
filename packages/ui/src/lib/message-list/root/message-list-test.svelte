<script lang="ts" module>
	export type TestMessage = { id: string; from: 'user' | 'agent'; text: string; height?: number };

	/** Messages with different heights, and the same ones on each call. */
	export function makeMessages(count: number, start = 0): TestMessage[] {
		return Array.from({ length: count }, (_, i) => {
			const index = start + i;
			return {
				id: `m${index}`,
				from: index % 2 ? 'agent' : 'user',
				text: `Message ${index}`,
				height: 40 + ((((index * 37) % 7) + 7) % 7) * 20
			};
		});
	}
</script>

<script lang="ts">
	import type { MessageListContext, MessageListViewportProps } from '../types.js';
	import { MessageList } from '../index.js';

	type Props = Partial<Omit<MessageListViewportProps<TestMessage>, 'children' | 'header'>> & {
		items?: TestMessage[];
		viewportHeight?: number;
		onContext?: (context: MessageListContext) => void;
		withHeader?: boolean;
		/** A line before the oldest message, as a date. */
		withFirstLine?: boolean;
	};
	let {
		items = makeMessages(3),
		viewportHeight = 400,
		onContext,
		withHeader = false,
		withFirstLine = false,
		...viewportProps
	}: Props = $props();

	let context = $state.raw<MessageListContext>();
	$effect(() => {
		if (context) onContext?.(context);
	});
</script>

{#snippet header()}
	<div data-testid="header" style="height: 30px">Older messages</div>
{/snippet}

<MessageList.Root bind:context data-testid="root" style="width: 300px">
	<MessageList.Viewport
		{items}
		isOwn={(message) => message.from === 'user'}
		aria-label="Conversation"
		data-testid="viewport"
		style="height: {viewportHeight}px; font: 16px/20px monospace"
		header={withHeader ? header : undefined}
		{...viewportProps}
	>
		{#snippet children(message, index)}
			{#if withFirstLine && !index}
				<div style="height: 50px">A date</div>
			{/if}
			<MessageList.Item data-testid={message.id} data-index={index}>
				<div style="min-height: {message.height ?? 40}px; white-space: pre-wrap">
					{message.text}
				</div>
			</MessageList.Item>
		{/snippet}
	</MessageList.Viewport>
	<MessageList.ScrollToLatest data-testid="latest">
		{#snippet children({ unread })}
			{unread ? `${unread} new messages` : 'Scroll to the latest message'}
		{/snippet}
	</MessageList.ScrollToLatest>
</MessageList.Root>

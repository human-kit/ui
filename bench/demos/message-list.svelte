<script>
	import { MessageList } from '@human-kit/ui/message-list';

	let { tick = 0 } = $props();
	let messages = $state(
		Array.from({ length: 20 }, (_, i) => ({ id: i, own: i % 2 === 0, text: `Message ${i}` }))
	);
	const add = () => messages.push({ id: messages.length, own: true, text: 'A new message' });
</script>

<button type="button" onclick={add}>Send</button>
<MessageList.Root>
	<MessageList.Viewport
		items={messages}
		isOwn={(message) => message.own}
		aria-label="Conversation {tick}"
		style="height: 200px"
	>
		{#snippet children(message)}
			<MessageList.Item>{message.text} {tick}</MessageList.Item>
		{/snippet}
	</MessageList.Viewport>
	<MessageList.ScrollToLatest>Latest</MessageList.ScrollToLatest>
</MessageList.Root>

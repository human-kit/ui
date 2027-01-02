<script lang="ts">
	import { MessageList } from '../index.js';
	import { Reasoning } from '../../reasoning/index.js';

	const messages = Array.from({ length: 30 }, (_, index) => ({ id: index }));
	let { items = messages, contentStyle }: { items?: { id: number }[]; contentStyle?: string } =
		$props();
</script>

<MessageList.Root style="width: 300px">
	<MessageList.Viewport
		{items}
		aria-label="Conversation"
		data-testid="viewport"
		style="height: 400px"
	>
		{#snippet children(message)}
			<MessageList.Item style="min-height: 60px">
				<Reasoning.Root>
					<Reasoning.Trigger data-testid="trigger-{message.id}">Thought</Reasoning.Trigger>
					<Reasoning.Content style={contentStyle} data-testid="content-{message.id}">
						<div style="height: 250px">Reasoning {message.id}</div>
					</Reasoning.Content>
				</Reasoning.Root>
				<p style="margin: 0; height: 100px">Answer {message.id}</p>
			</MessageList.Item>
		{/snippet}
	</MessageList.Viewport>
</MessageList.Root>

<script lang="ts">
	import { MessageList, Reasoning, Shimmer } from '@human-kit/ui';
	import {
		Composer,
		type ComposerContext,
		type ComposerSubmitDetail
	} from '@human-kit/ui/composer';
	import { toMarkdown } from '@human-kit/ui/composer/markdown';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import { onDestroy } from 'svelte';

	type Message = { id: number; from: 'user' | 'agent'; text: string; thought?: string };

	const ANSWER =
		'Start in Alfama while the streets are quiet. Walk up to the castle, then down through the ' +
		'narrow lanes to the river.\n\nTake the tram to Belém after lunch. The monastery closes at ' +
		'five, thus go there first, and keep the tower for the light of the evening.\n\nOn Sunday the ' +
		'tile museum is a good plan for the rain. It is small, and two hours are enough. Have dinner ' +
		'in Campo de Ourique: the market has a table for each taste, and it stays open late.';
	const THOUGHT =
		'The user has two days. Saturday is dry, thus the walk goes first. Sunday can bring rain, thus ' +
		'a museum is a safe plan.';

	let messages = $state<Message[]>([
		{ id: 1, from: 'user', text: 'I go to Lisbon in March. Is the weather good?' },
		{
			id: 2,
			from: 'agent',
			text: 'March is mild, with some rain. Take a light coat, and plan one thing indoors for each day.'
		},
		{ id: 3, from: 'user', text: 'Which part of the city is the best one to stay in?' },
		{
			id: 4,
			from: 'agent',
			text: 'Príncipe Real is quiet and central. Graça has the best views, and it is on a hill. Baixa is flat and near the trains, but it has the most visitors.'
		}
	]);
	let streaming = $state(false);
	let composer = $state<ComposerContext>();
	let timer: ReturnType<typeof setInterval> | undefined;
	let nextId = 5;

	// A fake agent: it thinks first, and then the answer comes a word at a time.
	function ask(text: string) {
		if (streaming || !text.trim()) return;
		messages.push({ id: nextId++, from: 'user', text });
		messages.push({ id: nextId++, from: 'agent', text: '', thought: '' });
		const answer = messages[messages.length - 1];
		const thought = THOUGHT.split(/(?<= )/);
		const words = ANSWER.split(/(?<= )/);
		streaming = true;
		timer = setInterval(() => {
			if (thought.length) answer.thought += thought.shift()!;
			else if (words.length) answer.text += words.shift()!;
			else {
				clearInterval(timer);
				streaming = false;
			}
		}, 40);
	}

	function onSubmit(detail: ComposerSubmitDetail) {
		if (detail.isEmpty || streaming) return;
		ask(toMarkdown(detail.value));
		composer?.clear();
	}

	onDestroy(() => clearInterval(timer));
</script>

<div class="flex w-full max-w-xl flex-col gap-3 text-sm text-neutral-900 dark:text-white">
	<MessageList.Root class="border border-neutral-200 dark:border-neutral-800">
		<MessageList.Viewport
			items={messages}
			isOwn={(message) => message.from === 'user'}
			anchor="start"
			{streaming}
			aria-label="Conversation"
			class="h-96 scroll-pt-4 outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
			contentClass="p-4"
		>
			{#snippet children(message)}
				<MessageList.Item
					class="group mb-6 flex flex-col outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-offset-4 data-focus-visible:outline-neutral-900 data-own:items-end dark:data-focus-visible:outline-white"
				>
					{#if message.thought !== undefined}
						<Reasoning.Root
							streaming={!message.text}
							class="text-neutral-500 dark:text-neutral-400"
						>
							<Reasoning.Trigger
								class="mb-1 outline-none hover:text-neutral-900 data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:hover:text-white dark:data-focus-visible:outline-white"
							>
								<Shimmer.Text>{message.text ? 'Thought for' : 'Thinking'}</Shimmer.Text>
								<Shimmer.Elapsed />
							</Reasoning.Trigger>
							<Reasoning.Content>
								<p class="mb-3 border-l border-neutral-200 pl-3 dark:border-neutral-800">
									{message.thought}
								</p>
							</Reasoning.Content>
						</Reasoning.Root>
					{/if}
					<p
						class="m-0! max-w-full leading-6 whitespace-pre-wrap group-data-own:max-w-[80%] group-data-own:bg-neutral-100 group-data-own:px-3 group-data-own:py-2 dark:group-data-own:bg-neutral-800"
					>
						{message.text}
					</p>
				</MessageList.Item>
			{/snippet}
		</MessageList.Viewport>
		<MessageList.ScrollToLatest
			aria-label="Scroll to the latest message"
			class="absolute bottom-3 left-1/2 flex size-8 -translate-x-1/2 items-center justify-center border border-neutral-300 bg-white outline-none hover:bg-neutral-100 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:border-neutral-700 dark:bg-neutral-950 dark:hover:bg-neutral-800 dark:focus-visible:outline-white"
		>
			<ArrowDown size={16} aria-hidden="true" />
		</MessageList.ScrollToLatest>
	</MessageList.Root>

	<Composer.Root
		bind:context={composer}
		placeholder="Ask for a plan. Press Enter to send."
		submitOn="enter"
		{onSubmit}
		class="border border-neutral-300 bg-white focus-within:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-950 dark:focus-within:border-white"
	>
		<Composer.Content aria-label="Message" class="message-composer px-3 py-2 outline-none" />
	</Composer.Root>
	<button
		type="button"
		disabled={streaming}
		onclick={() => ask('Make a plan for two days.')}
		class="self-start border border-neutral-300 px-3 py-1.5 outline-none hover:bg-neutral-100 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 disabled:opacity-50 dark:border-neutral-700 dark:hover:bg-neutral-800 dark:focus-visible:outline-white"
	>
		Make a plan for two days
	</button>
</div>

<style>
	:global(.message-composer p) {
		margin: 0;
	}
	:global(.message-composer p[data-placeholder]::before) {
		float: left;
		height: 0;
		color: var(--color-neutral-500);
		content: attr(data-placeholder);
		pointer-events: none;
	}
</style>

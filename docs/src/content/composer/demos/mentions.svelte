<script lang="ts">
	import { Mention } from '@human-kit/ui';
	import {
		Composer,
		createComposerSchema,
		mentionNodeSpec,
		type ComposerContext,
		type ComposerSubmitDetail
	} from '@human-kit/ui/composer';
	import { toMarkdown } from '@human-kit/ui/composer/markdown';

	type Option = { id: string; label: string; hint?: string };

	const people: Option[] = [
		{ id: 'user:42', label: 'Ana Gómez', hint: 'Design' },
		{ id: 'user:7', label: 'Bruno Díaz', hint: 'Engineering' },
		{ id: 'user:13', label: 'Carla Ruiz', hint: 'Product' },
		{ id: 'user:21', label: 'Diego Paz', hint: 'Engineering' }
	];
	const topics: Option[] = [
		{ id: 'topic:design', label: 'design' },
		{ id: 'topic:release', label: 'release' },
		{ id: 'topic:support', label: 'support' }
	];
	const commands: Option[] = [
		{ id: 'cmd:shrug', label: 'shrug', hint: 'Adds ¯\\_(ツ)_/¯' },
		{ id: 'cmd:giphy', label: 'giphy', hint: 'Finds a GIF' }
	];

	// A fake server for the topics: it answers after a short delay.
	function searchTopics(query: string, { signal }: { signal: AbortSignal }) {
		return new Promise<Option[]>((resolve, reject) => {
			const timer = setTimeout(() => {
				const needle = query.toLowerCase();
				resolve(topics.filter((topic) => topic.label.includes(needle)));
			}, 400);
			signal.addEventListener('abort', () => {
				clearTimeout(timer);
				reject(new DOMException('Aborted', 'AbortError'));
			});
		});
	}

	const triggers = [
		{ char: '@', items: people },
		{ char: '#', items: searchTopics },
		{ char: '/', items: commands }
	];

	const schema = createComposerSchema({
		exclude: ['image', 'codeBlock'],
		nodes: { mention: mentionNodeSpec }
	});

	let composer = $state<ComposerContext>();
	let sent = $state<{ id: number; markdown: string }[]>([]);

	function onSubmit(detail: ComposerSubmitDetail) {
		if (detail.isEmpty) return;
		sent = [...sent, { id: Date.now(), markdown: toMarkdown(detail.value) }];
		composer?.clear();
	}
</script>

<div class="flex w-full max-w-xl flex-col gap-3">
	{#if sent.length}
		<ul class="flex flex-col gap-2" aria-label="Sent messages as Markdown">
			{#each sent as message (message.id)}
				<li
					class="border border-neutral-200 bg-neutral-50 p-2 font-mono text-xs break-all dark:border-neutral-800 dark:bg-neutral-900"
				>
					{message.markdown}
				</li>
			{/each}
		</ul>
	{/if}

	<Mention.Root {triggers}>
		<Composer.Root
			{schema}
			bind:context={composer}
			placeholder="Type @ for people, # for topics or / for commands"
			submitOn="enter"
			hasSendButton={false}
			{onSubmit}
			class="border border-neutral-300 bg-white focus-within:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-950 dark:focus-within:border-white"
		>
			<Composer.Content
				aria-label="Message"
				class="mention-prose min-h-20 p-3 text-sm text-neutral-900 outline-none dark:text-neutral-100"
			/>
			<Composer.Mention />
		</Composer.Root>

		<Mention.Popup
			class="min-w-56 border border-neutral-200 bg-white p-1 text-sm shadow-md dark:border-neutral-800 dark:bg-neutral-900"
		>
			<Mention.Loading class="px-2 py-1 text-neutral-500 dark:text-neutral-400"
				>Searching…</Mention.Loading
			>
			<Mention.Empty class="px-2 py-1 text-neutral-500 dark:text-neutral-400">
				{#snippet children(query)}
					{query ? `Nothing matches “${query}”` : 'Nothing to show'}
				{/snippet}
			</Mention.Empty>
			<Mention.List aria-label="Suggestions">
				{#snippet children(option)}
					<Mention.Item
						item={option}
						class="flex cursor-default items-center justify-between gap-3 px-2 py-1 text-neutral-900 outline-none data-[focused=true]:bg-neutral-100 dark:text-white dark:data-[focused=true]:bg-neutral-800"
					>
						<span>{option.label}</span>
						{#if option.hint}
							<span class="text-xs text-neutral-500 dark:text-neutral-400">{option.hint}</span>
						{/if}
					</Mention.Item>
				{/snippet}
			</Mention.List>
		</Mention.Popup>
	</Mention.Root>
</div>

<style>
	:global(.mention-prose p[data-placeholder]:first-child::before) {
		content: attr(data-placeholder);
		float: left;
		height: 0;
		pointer-events: none;
		color: var(--color-neutral-400);
	}
	:global(.mention-prose [data-mention-token]) {
		padding: 0 0.25rem;
		background: var(--color-neutral-100);
		color: var(--color-neutral-900);
		white-space: nowrap;
	}
	:global(.mention-prose [data-mention-token][data-trigger='#']) {
		background: var(--color-neutral-200);
	}
	:global(.dark .mention-prose [data-mention-token]) {
		background: var(--color-neutral-800);
		color: var(--color-neutral-100);
	}
</style>

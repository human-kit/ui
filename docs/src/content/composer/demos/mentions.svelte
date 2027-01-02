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
	import AtSign from '@lucide/svelte/icons/at-sign';
	import Hash from '@lucide/svelte/icons/hash';
	import Send from '@lucide/svelte/icons/send';
	import Slash from '@lucide/svelte/icons/slash';
	import { listRow, popupList } from '../../demo-classes.js';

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

	// Types the trigger for the user. A trigger opens only at the start of a word.
	function openTrigger(char: string) {
		const before = composer?.textBeforeCaret(1) ?? '';
		composer?.insertText(before.trim() ? ` ${char}` : char);
		composer?.focus();
	}

	const button =
		'inline-flex size-8 shrink-0 items-center justify-center outline-none transition-colors duration-100 data-pressed:duration-0 pointer-coarse:size-10 data-focus-visible:outline-2 data-focus-visible:outline-solid data-focus-visible:-outline-offset-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white';
	const quiet = `${button} text-neutral-600 hover:bg-neutral-100 data-pressed:bg-neutral-200 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700`;
	const send = `${button} ms-auto bg-neutral-900 text-white hover:bg-neutral-700 data-pressed:bg-neutral-600 data-disabled:bg-transparent data-disabled:text-neutral-400 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200 dark:data-pressed:bg-neutral-300 dark:data-disabled:bg-transparent dark:data-disabled:text-neutral-600`;
</script>

<div class="flex w-full max-w-xl flex-col gap-3">
	{#if sent.length}
		<ul
			class="m-0 flex list-none flex-col items-end gap-2 p-0"
			aria-label="Sent messages as Markdown"
		>
			{#each sent as message (message.id)}
				<li
					class="max-w-[85%] bg-neutral-100 px-3 py-2 font-mono text-xs/5 wrap-anywhere whitespace-pre-wrap text-neutral-900 transition-[opacity,translate] duration-200 motion-reduce:transition-none starting:translate-y-2 starting:opacity-0 dark:bg-neutral-800 dark:text-neutral-100"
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
			placeholder="Write a message, or type @"
			submitOn="enter"
			{onSubmit}
			class="flex flex-col border border-neutral-300 bg-white transition-colors data-focused:border-neutral-500 dark:border-neutral-700 dark:bg-neutral-950 dark:data-focused:border-neutral-400"
		>
			{#snippet children(editor)}
				<Composer.Content
					aria-label="Message"
					class="mention-prose max-h-[min(16rem,40dvh)] min-h-16 overflow-y-auto px-3 pt-3 pb-2 text-base text-neutral-900 outline-none sm:text-sm pointer-coarse:px-4 pointer-coarse:text-[16px] dark:text-neutral-100"
				/>
				<Composer.Mention />

				<div class="flex items-center p-1">
					<Composer.Button
						aria-label="Mention a person"
						onPress={() => openTrigger('@')}
						class={quiet}
					>
						<AtSign size={16} />
					</Composer.Button>
					<Composer.Button aria-label="Add a topic" onPress={() => openTrigger('#')} class={quiet}>
						<Hash size={16} />
					</Composer.Button>
					<Composer.Button
						aria-label="Add a command"
						onPress={() => openTrigger('/')}
						class={quiet}
					>
						<Slash size={16} />
					</Composer.Button>
					<Composer.Button
						aria-label="Send"
						disabled={editor.isEmpty}
						onPress={() => editor.submit()}
						class={send}
					>
						<Send size={16} />
					</Composer.Button>
				</div>
			{/snippet}
		</Composer.Root>

		<Mention.Popup
			class="max-w-[calc(100vw-2rem)] min-w-56 border border-neutral-200 bg-white p-1 text-sm shadow-md dark:border-neutral-800 dark:bg-neutral-900"
		>
			<Mention.Loading
				class="px-2 py-1.5 text-neutral-500 pointer-coarse:py-2.5 dark:text-neutral-400"
			>
				Searching…
			</Mention.Loading>
			<Mention.Empty
				class="px-2 py-1.5 text-neutral-500 pointer-coarse:py-2.5 dark:text-neutral-400"
			>
				{#snippet children(query)}
					{query ? `Nothing matches “${query}”` : 'Nothing to show'}
				{/snippet}
			</Mention.Empty>
			<Mention.List aria-label="Suggestions" class={popupList.mention}>
				{#snippet children(option)}
					<Mention.Item
						item={option}
						class="flex cursor-default items-center justify-between gap-3 px-2 py-1.5 text-neutral-900 outline-none data-[focused=true]:bg-neutral-100 {listRow.press} {listRow.touch} dark:text-white dark:data-[focused=true]:bg-neutral-800 {listRow.forced}"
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
	:global {
		.mention-prose {
			:where(p, ul, ol, li, blockquote) {
				margin: 0;
			}
			:where(p, ul, ol, blockquote) + :where(p, ul, ol, blockquote) {
				margin-top: 0.5rem;
			}
			p[data-placeholder]:first-child::before {
				content: attr(data-placeholder);
				float: inline-start;
				width: 100%;
				height: 1lh;
				margin-bottom: -1lh;
				overflow: hidden;
				text-overflow: ellipsis;
				white-space: nowrap;
				pointer-events: none;
				opacity: 0.6;
			}
			ul,
			ol {
				list-style: disc;
				padding: 0;
				padding-inline-start: 1.25rem;
			}
			ol {
				list-style: decimal;
			}
			blockquote {
				border-inline-start: 2px solid color-mix(in oklab, currentColor 30%, transparent);
				padding-inline-start: 0.75rem;
			}
			[data-mention-token] {
				padding: 0 0.25rem;
				background: color-mix(in oklab, currentColor 10%, transparent);
				white-space: nowrap;
			}
			[data-mention-token][data-trigger='#'] {
				background: color-mix(in oklab, currentColor 20%, transparent);
			}
		}
	}
</style>

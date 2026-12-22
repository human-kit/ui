<script lang="ts">
	import { PreviewCard } from '@human-kit/ui';

	type Entry = { href: string; title: string; text: string; parts: string[] };

	const entries: Record<'menu' | 'popover' | 'tooltip', Entry> = {
		menu: {
			href: '/docs/menu',
			title: 'Menu',
			text: 'A list of actions on a button, with submenus and checkbox items.',
			parts: ['Root', 'Trigger', 'Content', 'Item']
		},
		popover: {
			href: '/docs/popover',
			title: 'Popover',
			text: 'A panel next to its trigger, for any content.',
			parts: ['Root', 'Trigger', 'Content']
		},
		tooltip: {
			href: '/docs/tooltip',
			title: 'Tooltip',
			text: 'A short description of a control.',
			parts: ['Root', 'Trigger', 'Content', 'Arrow']
		}
	};

	const linkClass =
		'font-medium text-neutral-900 underline decoration-neutral-300 underline-offset-4 outline-none ' +
		'hover:decoration-neutral-900 focus-visible:outline-solid focus-visible:outline-2 ' +
		'focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:text-white ' +
		'dark:decoration-neutral-600 dark:hover:decoration-white dark:focus-visible:outline-white';
</script>

{#snippet link(entry: Entry)}
	<PreviewCard.Trigger href={entry.href} payload={entry} class={linkClass}>
		{entry.title}
	</PreviewCard.Trigger>
{/snippet}

<PreviewCard.Root>
	<p class="mt-0 max-w-sm text-sm leading-6 text-neutral-600 dark:text-neutral-300">
		For a list of actions, use {@render link(entries.menu)}. For a form or a filter, use
		{@render link(entries.popover)}. For the name of an icon button, use
		{@render link(entries.tooltip)}.
	</p>
	<PreviewCard.Content
		placement="top"
		class="w-64 border border-neutral-200 bg-white p-4 text-sm shadow-lg duration-200 data-switching:transition-[left,top] motion-reduce:transition-none dark:border-neutral-800 dark:bg-neutral-900"
	>
		{#snippet children({ payload }: { payload: Entry })}
			<p class="mt-0 font-medium text-neutral-900 dark:text-white">{payload.title}</p>
			<p class="mt-1 text-neutral-500 dark:text-neutral-400">{payload.text}</p>
			<ul class="m-0 mt-3 flex list-none flex-wrap gap-1 p-0">
				{#each payload.parts as part (part)}
					<li
						class="mt-0 border border-neutral-200 px-1.5 py-0.5 text-xs text-neutral-600 dark:border-neutral-700 dark:text-neutral-300"
					>
						{part}
					</li>
				{/each}
			</ul>
		{/snippet}
	</PreviewCard.Content>
</PreviewCard.Root>

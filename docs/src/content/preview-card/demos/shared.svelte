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
			text: 'A short description of a control, for the pointer and the keyboard.',
			parts: ['Root', 'Trigger', 'Content', 'Arrow']
		}
	};

	const linkClass =
		'font-medium text-neutral-900 underline decoration-neutral-300 underline-offset-4 outline-none ' +
		'hover:decoration-neutral-900 data-pressed:opacity-60 focus-visible:outline-solid focus-visible:outline-2 ' +
		'focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:text-white ' +
		'dark:decoration-neutral-600 dark:hover:decoration-white dark:focus-visible:outline-white';
	const cardClass =
		'group w-64 origin-(--transform-origin) border border-neutral-200 bg-white p-4 text-sm shadow-lg ' +
		'dark:border-neutral-800 dark:bg-neutral-900 ' +
		'transition-opacity duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-safe:transition-[opacity,scale] ' +
		'data-starting-style:opacity-0 motion-safe:data-starting-style:scale-97 ' +
		'data-ending-style:opacity-0 data-ending-style:duration-100 motion-safe:data-ending-style:scale-97 ' +
		'data-instant:transition-none ' +
		// From one link to the next, the card moves.
		'motion-safe:data-switching:transition-[left,top,opacity,scale]';
</script>

{#snippet link(entry: Entry)}
	<PreviewCard.Trigger href={entry.href} payload={entry} class={linkClass}>
		{entry.title}
	</PreviewCard.Trigger>
{/snippet}

<PreviewCard.Root>
	<div class="max-w-sm">
		<p class="text-sm leading-6 text-neutral-600 dark:text-neutral-300">
			For a list of actions, use {@render link(entries.menu)}. For a form or a filter, use
			{@render link(entries.popover)}. For the name of an icon button, use
			{@render link(entries.tooltip)}.
		</p>
		<!-- Only where the finger is the pointer: there, the card does not open. -->
		<p class="hidden mt-3 text-xs text-neutral-500 pointer-coarse:block dark:text-neutral-400">
			On a touch screen, the link opens the page.
		</p>
	</div>
	<PreviewCard.Content placement="top" class={cardClass}>
		{#snippet children({ payload }: { payload: Entry })}
			{#key payload}
				<!-- The new text fades in after a move, and not when the card opens. -->
				<div class="transition-opacity duration-150 group-data-switching:starting:opacity-0">
					<p class="font-medium text-neutral-900 dark:text-white">{payload.title}</p>
					<p class="mt-1 min-h-10 text-neutral-500 dark:text-neutral-400">{payload.text}</p>
					<ul class="mt-3 flex flex-wrap gap-1">
						{#each payload.parts as part (part)}
							<li
								class="border border-neutral-200 px-1.5 py-0.5 text-xs text-neutral-600 dark:border-neutral-700 dark:text-neutral-300"
							>
								{part}
							</li>
						{/each}
					</ul>
				</div>
			{/key}
		{/snippet}
	</PreviewCard.Content>
</PreviewCard.Root>

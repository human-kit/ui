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
		'hover:decoration-neutral-900 active:opacity-60 focus-visible:outline-solid focus-visible:outline-2 ' +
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
		class="shared-card w-64 border border-neutral-200 bg-white p-4 text-sm shadow-lg dark:border-neutral-800 dark:bg-neutral-900"
	>
		{#snippet children({ payload }: { payload: Entry })}
			{#key payload}
				<div class="shared-card-text">
					<p class="mt-0 font-medium text-neutral-900 dark:text-white">{payload.title}</p>
					<p class="mt-1 min-h-10 text-neutral-500 dark:text-neutral-400">{payload.text}</p>
					<ul class="m-0 mt-3 flex list-none flex-wrap gap-1 p-0">
						{#each payload.parts as part (part)}
							<li
								class="mt-0 border border-neutral-200 px-1.5 py-0.5 text-xs text-neutral-600 dark:border-neutral-700 dark:text-neutral-300"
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

<style>
	:global(.shared-card) {
		transform-origin: var(--transform-origin);
	}
	:global(.shared-card[data-entering]) {
		animation: shared-card-in 0.15s cubic-bezier(0.23, 1, 0.32, 1);
	}
	:global(.shared-card[data-exiting]) {
		animation: shared-card-out 0.1s ease-out forwards;
	}
	/* From one link to the next: the card moves, and the new text fades in. */
	:global(.shared-card[data-switching]) {
		transition:
			left 0.18s cubic-bezier(0.23, 1, 0.32, 1),
			top 0.18s cubic-bezier(0.23, 1, 0.32, 1);
	}
	:global(.shared-card[data-switching] .shared-card-text) {
		animation: shared-card-text 0.12s ease-out;
	}

	@keyframes -global-shared-card-in {
		from {
			opacity: 0;
			transform: scale(0.97);
		}
	}
	@keyframes -global-shared-card-out {
		to {
			opacity: 0;
			transform: scale(0.98);
		}
	}
	@keyframes -global-shared-card-text {
		from {
			opacity: 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		:global(.shared-card),
		:global(.shared-card-text) {
			animation: none !important;
			transition: none !important;
		}
	}
</style>

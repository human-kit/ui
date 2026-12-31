<script lang="ts">
	import { Menubar } from '@human-kit/ui';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { listRow } from '../../demo-classes.js';

	let lastAction = $state('—');

	const menus = [
		{ name: 'Insert', items: ['Image', 'Table', 'Chart'] },
		{ name: 'Format', items: ['Bold', 'Italic', 'Clear the format'] },
		{ name: 'Tools', items: ['Word count', 'Spelling'] }
	];

	const triggerClass =
		'flex h-8 pointer-coarse:h-10 w-full cursor-default items-center justify-between gap-6 px-3 text-sm ' +
		'text-neutral-700 outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 ' +
		'focus-visible:outline-neutral-900 data-[state=closed]:data-pressed:bg-neutral-200 dark:data-[state=closed]:data-pressed:bg-neutral-700 data-hovered:bg-neutral-100 ' +
		'data-[state=open]:bg-neutral-900 data-[state=open]:text-white dark:text-neutral-200 ' +
		'dark:data-hovered:bg-neutral-800 dark:focus-visible:outline-white ' +
		'dark:data-[state=open]:bg-white dark:data-[state=open]:text-neutral-900';
	const itemClass =
		`flex cursor-default items-center px-2 py-1.5 ${listRow.touch} text-sm text-neutral-700 outline-none ` +
		'data-pressed:opacity-80 data-highlighted:bg-neutral-900 data-highlighted:text-white dark:text-neutral-200 ' +
		'dark:data-highlighted:bg-white dark:data-highlighted:text-neutral-900';
</script>

<div class="flex flex-col items-center gap-4">
	<Menubar.Root
		aria-label="Document"
		orientation="vertical"
		class="flex w-40 flex-col border border-neutral-200 bg-white p-1 dark:border-neutral-800 dark:bg-neutral-900"
	>
		{#each menus as { name, items } (name)}
			<Menubar.Menu value={name}>
				<Menubar.Trigger class={triggerClass}>
					{name}
					<ChevronRight class="size-4 rtl:-scale-x-100" />
				</Menubar.Trigger>
				<Menubar.Content
					class="min-w-40 border border-neutral-200 bg-white p-1 shadow-md outline-none transition-opacity duration-100 data-ending-style:opacity-0 data-instant:duration-0 dark:border-neutral-800 dark:bg-neutral-900"
				>
					{#each items as item (item)}
						<Menubar.Item class={itemClass} onAction={() => (lastAction = item)}
							>{item}</Menubar.Item
						>
					{/each}
				</Menubar.Content>
			</Menubar.Menu>
		{/each}
	</Menubar.Root>

	<p class="text-sm text-neutral-600 dark:text-neutral-300">Last action: {lastAction}</p>
</div>

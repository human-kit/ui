<script lang="ts">
	import { Menu } from '@human-kit/ui';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { listRow } from '../../demo-classes.js';

	const itemClass =
		'flex cursor-default items-center px-2 py-1.5 text-sm text-neutral-900 outline-none ' +
		`${listRow.touch} ` +
		'data-disabled:cursor-not-allowed data-disabled:opacity-40 data-highlighted:bg-neutral-100 ' +
		'dark:text-neutral-100 dark:data-highlighted:bg-neutral-800 ' +
		'forced-colors:data-highlighted:forced-color-adjust-none forced-colors:data-highlighted:bg-[Highlight] ' +
		'forced-colors:data-highlighted:text-[HighlightText]';
	const contentClass =
		'min-w-44 border border-neutral-200 bg-white p-1 shadow-md transition-opacity duration-100 ease-[cubic-bezier(0.23,1,0.32,1)] data-ending-style:opacity-0 ' +
		'dark:border-neutral-800 dark:bg-neutral-900';
</script>

<Menu.Root>
	<Menu.Trigger
		class="inline-flex h-8 pointer-coarse:h-10 items-center justify-center gap-2 bg-black px-3 text-sm font-medium text-white outline-none transition-colors duration-100 data-pressed:duration-0 hover:bg-neutral-700 data-pressed:bg-neutral-600 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200 dark:data-pressed:bg-neutral-300 dark:focus-visible:outline-white"
	>
		Actions
	</Menu.Trigger>
	<Menu.Content class={contentClass}>
		<Menu.Item class={itemClass}>Cut</Menu.Item>
		<Menu.Item class={itemClass}>Copy</Menu.Item>
		<Menu.SubmenuRoot>
			<Menu.SubmenuTrigger class={itemClass + ' justify-between'}>
				Share
				<ChevronRight class="ml-4 size-4" />
			</Menu.SubmenuTrigger>
			<Menu.Content class={contentClass}>
				<Menu.Item class={itemClass}>Email</Menu.Item>
				<Menu.Item class={itemClass}>Messages</Menu.Item>
				<Menu.Item class={itemClass}>Copy link</Menu.Item>
			</Menu.Content>
		</Menu.SubmenuRoot>
		<Menu.Separator class="my-1 h-px bg-neutral-200 dark:bg-neutral-800" />
		<Menu.Item
			class={itemClass +
				' text-red-600 data-highlighted:bg-red-600 data-highlighted:text-white dark:text-red-400 dark:data-highlighted:bg-red-600'}
		>
			Delete
		</Menu.Item>
	</Menu.Content>
</Menu.Root>

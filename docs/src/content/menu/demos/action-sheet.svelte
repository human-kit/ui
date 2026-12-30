<script lang="ts">
	import { Drawer, Menu } from '@human-kit/ui';

	// One open state for the menu and the drawer: the drawer is the sheet of the menu. Escape, an
	// item or a press outside closes the menu, and the same value closes the sheet.
	let open = $state(false);
	let trigger = $state<HTMLButtonElement | null>(null);
	let lastAction = $state('—');

	const itemClass =
		'flex cursor-default items-center px-4 py-3 text-base text-neutral-800 outline-none ' +
		'data-highlighted:bg-neutral-100 dark:text-neutral-100 dark:data-highlighted:bg-neutral-800 ' +
		'forced-colors:data-highlighted:forced-color-adjust-none forced-colors:data-highlighted:bg-[Highlight] ' +
		'forced-colors:data-highlighted:text-[HighlightText]';
</script>

<div class="flex flex-col items-center gap-3">
	<Menu.Root bind:open>
		<Menu.Trigger
			bind:element={trigger}
			class="inline-flex h-8 pointer-coarse:h-10 items-center justify-center gap-2 bg-black px-3 text-sm font-medium text-white outline-none transition-colors duration-100 data-pressed:duration-0 hover:bg-neutral-700 data-pressed:bg-neutral-600 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200 dark:data-pressed:bg-neutral-300 dark:focus-visible:outline-white"
		>
			Photo actions
		</Menu.Trigger>

		<Drawer.Root bind:open triggerRef={trigger}>
			<Drawer.Portal>
				<Drawer.Overlay
					class="bg-black/50 transition-opacity duration-[max(120ms,calc(var(--drawer-swipe-strength,1)*300ms))] ease-[cubic-bezier(0.32,0.72,0,1)] data-[state=closed]:opacity-0 data-[starting-style]:opacity-0"
				/>
				<Drawer.Content
					class="bg-white pb-4 transition-[translate] duration-[max(120ms,calc(var(--drawer-swipe-strength,1)*300ms))] ease-[cubic-bezier(0.32,0.72,0,1)] motion-safe:data-[state=closed]:[--drawer-closed:100%] motion-safe:data-[starting-style]:[--drawer-closed:100%] data-[swiping]:transition-none motion-reduce:transition-opacity motion-reduce:data-[state=closed]:opacity-0 motion-reduce:data-[starting-style]:opacity-0 dark:bg-neutral-900"
					style="translate: 0 var(--drawer-closed, var(--drawer-swipe-movement-y));"
				>
					<div class="mx-auto mt-3 h-1 w-10 rounded-full bg-neutral-300 dark:bg-neutral-700"></div>
					<Drawer.Title
						class="mx-auto w-full max-w-sm px-4 pt-3 pb-2 text-sm text-neutral-500 dark:text-neutral-400"
					>
						Photo actions
					</Drawer.Title>
					<!-- No floating position: the menu is the content of the sheet. Its exit lasts as long
					     as the one of the sheet: without it, the items go at once and the sheet shrinks. -->
					<Menu.Content
						positioning={false}
						class="mx-auto w-full max-w-sm outline-none transition-[visibility] duration-[max(120ms,calc(var(--drawer-swipe-strength,1)*300ms))] data-[exiting]:invisible"
					>
						<Menu.Item class={itemClass} onAction={() => (lastAction = 'Share')}>Share</Menu.Item>
						<Menu.Item class={itemClass} onAction={() => (lastAction = 'Copy link')}>
							Copy link
						</Menu.Item>
						<Menu.Item class={itemClass} onAction={() => (lastAction = 'Download')}>
							Download
						</Menu.Item>
						<Menu.Separator class="my-1 h-px bg-neutral-200 dark:bg-neutral-800" />
						<Menu.Item
							class={itemClass + ' text-red-600 dark:text-red-400'}
							onAction={() => (lastAction = 'Delete')}
						>
							Delete
						</Menu.Item>
					</Menu.Content>
				</Drawer.Content>
			</Drawer.Portal>
		</Drawer.Root>
	</Menu.Root>

	<p class="text-sm text-neutral-500 dark:text-neutral-400">Last action: {lastAction}</p>
</div>

<script lang="ts">
	import { Command, Dialog } from '@human-kit/ui';
	import type { CommandItemData } from '@human-kit/ui/command';
	import { listRow } from '../../demo-classes.js';

	let last = $state('');

	const items: CommandItemData[] = [
		{ id: 'new', label: 'New document', group: 'Documents', shortcut: 'Mod+Shift+D' },
		{ id: 'import', label: 'Import a file', group: 'Documents', keywords: ['upload', 'csv'] },
		{
			id: 'theme',
			label: 'Change the theme',
			description: 'Light, dark, or the same as your device',
			group: 'Settings',
			items: [
				{ id: 'light', label: 'Light' },
				{ id: 'dark', label: 'Dark' },
				{ id: 'system', label: 'System' }
			]
		},
		{ id: 'invite', label: 'Invite a person', group: 'Settings', keywords: ['member', 'team'] },
		{
			id: 'billing',
			label: 'Billing',
			description: 'Only for owners',
			group: 'Settings',
			disabled: true
		},
		{ id: 'docs', label: 'Read about Dialog', group: 'Help', href: '/docs/dialog' }
	];
</script>

<div class="flex flex-col items-center gap-3">
	<Command.Root
		{items}
		hotkey="Mod+J"
		registerShortcuts
		escape="clear"
		onAction={(item) => (last = item.label)}
	>
		{#snippet children({ page })}
			<Command.Dialog>
				<Command.Trigger
					class="inline-flex h-8 items-center gap-6 pointer-coarse:h-10 border border-neutral-300 px-4 text-sm text-neutral-600 outline-none transition-colors duration-100 hover:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:border-neutral-700 dark:text-neutral-300 dark:focus-visible:outline-white"
				>
					Search commands
					<!-- A phone has no keys for it: show the shortcut only with a mouse or a trackpad. -->
					<Command.Shortcut
						keys="Mod+J"
						class="hidden gap-1 text-xs text-neutral-600 [@media(hover:hover)_and_(pointer:fine)]:flex dark:text-neutral-300"
					/>
				</Command.Trigger>
				<Command.Portal>
					<Command.Overlay class="bg-black/50" />
					<Command.Content
						class="mt-2 flex h-[min(26rem,calc(var(--command-viewport-height)-1rem))] w-[calc(100vw-1rem)] max-w-136 flex-col self-start border border-neutral-200 bg-white text-neutral-900 outline-none sm:mt-[12dvh] sm:h-[min(26rem,calc(var(--command-viewport-height)-12dvh-1rem))] dark:border-neutral-800 dark:bg-neutral-900 dark:text-white"
					>
						<div
							class="flex shrink-0 items-center border-b border-neutral-200 dark:border-neutral-800"
						>
							<Command.Back
								class="flex size-12 shrink-0 items-center justify-center outline-none transition-colors duration-100 hover:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
							>
								<svg
									viewBox="0 0 16 16"
									class="size-4 rtl:-scale-x-100"
									fill="none"
									aria-hidden="true"
								>
									<path d="m10 3-5 5 5 5" stroke="currentColor" stroke-width="1.5" />
								</svg>
							</Command.Back>
							<Command.Input
								placeholder={page?.label ?? 'Search commands'}
								class="h-12 min-w-0 flex-1 bg-transparent px-4 text-base pointer-coarse:text-[16px] outline-none placeholder:text-neutral-500 dark:placeholder:text-neutral-400"
							/>
							<!-- With the keyboard of a phone open, there is little backdrop to press. -->
							<Dialog.Close
								aria-label="Close"
								class="flex size-12 shrink-0 items-center justify-center text-neutral-600 outline-none transition-colors duration-100 hover:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
							>
								<svg viewBox="0 0 16 16" class="size-4" fill="none" aria-hidden="true">
									<path d="m4 4 8 8m0-8-8 8" stroke="currentColor" stroke-width="1.5" />
								</svg>
							</Dialog.Close>
						</div>
						<div class="relative min-h-0 flex-1">
							<Command.List
								class="h-full overflow-y-auto overscroll-contain p-1"
								headingClass="px-3 pt-3 pb-1 text-xs text-neutral-500 dark:text-neutral-400"
							>
								{#snippet children(item)}
									<Command.Item
										{item}
										class="flex min-h-10 cursor-default items-center gap-3 px-3 py-2 {listRow.touch} text-sm data-disabled:opacity-50 data-focused:bg-neutral-100 dark:data-focused:bg-neutral-800 {listRow.press} {listRow.forced}"
									>
										<span class="min-w-0 flex-1">
											<span class="block">{item.label}</span>
											{#if item.description}
												<span class="block text-xs text-neutral-600 dark:text-neutral-300">
													{item.description}
												</span>
											{/if}
										</span>
										{#if item.shortcut}
											<Command.Shortcut
												keys={item.shortcut}
												class="hidden gap-1 text-xs text-neutral-600 [@media(hover:hover)_and_(pointer:fine)]:flex dark:text-neutral-300"
											/>
										{:else if item.items}
											<svg
												viewBox="0 0 16 16"
												class="size-4 text-neutral-500 rtl:-scale-x-100"
												fill="none"
												aria-hidden="true"
											>
												<path d="m6 3 5 5-5 5" stroke="currentColor" stroke-width="1.5" />
											</svg>
										{/if}
									</Command.Item>
								{/snippet}
							</Command.List>
							<Command.Empty
								class="absolute inset-x-0 top-4 px-4 text-center text-sm text-neutral-500 dark:text-neutral-400"
							/>
						</div>
					</Command.Content>
				</Command.Portal>
			</Command.Dialog>
		{/snippet}
	</Command.Root>

	<p class="text-sm text-neutral-600 dark:text-neutral-300">
		Last command: {last || 'none'}
	</p>
</div>

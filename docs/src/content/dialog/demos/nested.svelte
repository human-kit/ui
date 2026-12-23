<script lang="ts">
	import { Button, Dialog } from '@human-kit/ui';

	// The first panel takes a step back while the second one is open.
	let nestedOpen = $state(false);
</script>

<Dialog.Root>
	{#snippet children({ close })}
		<Dialog.Trigger
			class="inline-flex h-8 pointer-coarse:h-10 items-center justify-center gap-2 bg-black px-3 text-sm font-medium text-white outline-none transition-colors duration-100 data-pressed:duration-0 hover:bg-neutral-700 data-pressed:bg-neutral-600 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200 dark:data-pressed:bg-neutral-300 dark:focus-visible:outline-white"
		>
			Open first dialog
		</Dialog.Trigger>
		<Dialog.Portal>
			<Dialog.Overlay
				class="fixed inset-0 bg-black/50 transition-opacity duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-120"
			/>
			<Dialog.Content
				class="w-100 max-w-[90vw] border border-neutral-200 bg-white p-6 shadow-lg dark:border-neutral-800 dark:bg-neutral-900 transition-[opacity,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-120 motion-safe:data-starting-style:scale-97 motion-safe:data-ending-style:scale-97 {nestedOpen
					? 'motion-safe:scale-97'
					: ''}"
			>
				<Dialog.Title class="mb-4 text-lg font-semibold text-neutral-900 dark:text-white">
					First dialog
				</Dialog.Title>
				<Dialog.Description class="mb-6 text-sm text-neutral-600 dark:text-neutral-300">
					Open a second dialog on top. Escape and outside clicks only close the topmost one.
				</Dialog.Description>

				<Dialog.Root bind:open={nestedOpen}>
					{#snippet children({ close: closeNested })}
						<Dialog.Trigger
							class="inline-flex h-8 pointer-coarse:h-10 items-center justify-center gap-2 bg-black px-3 text-sm font-medium text-white outline-none transition-colors duration-100 data-pressed:duration-0 hover:bg-neutral-700 data-pressed:bg-neutral-600 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200 dark:data-pressed:bg-neutral-300 dark:focus-visible:outline-white"
						>
							Open nested dialog
						</Dialog.Trigger>
						<Dialog.Portal>
							<Dialog.Overlay
								class="fixed inset-0 bg-black/50 data-nested:bg-transparent transition-opacity duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-120"
							/>
							<Dialog.Content
								class="w-87.5 max-w-[85vw] border border-neutral-200 bg-white p-6 shadow-lg dark:border-neutral-800 dark:bg-neutral-900 transition-[opacity,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-120 motion-safe:data-starting-style:scale-97 motion-safe:data-ending-style:scale-97"
							>
								<Dialog.Title class="mb-4 text-lg font-semibold text-neutral-900 dark:text-white">
									Nested dialog
								</Dialog.Title>
								<Dialog.Description class="mb-6 text-sm text-neutral-600 dark:text-neutral-300">
									This dialog stacks above the first one.
								</Dialog.Description>
								<div class="flex justify-end">
									<Button.Root
										onclick={closeNested}
										class="inline-flex h-8 pointer-coarse:h-10 items-center justify-center gap-2 bg-black px-3 text-sm font-medium text-white outline-none transition-colors duration-100 data-pressed:duration-0 hover:bg-neutral-700 data-pressed:bg-neutral-600 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200 dark:data-pressed:bg-neutral-300 dark:focus-visible:outline-white"
									>
										Close nested
									</Button.Root>
								</div>
							</Dialog.Content>
						</Dialog.Portal>
					{/snippet}
				</Dialog.Root>

				<div class="mt-4 flex justify-end">
					<Button.Root
						onclick={close}
						class="inline-flex h-8 pointer-coarse:h-10 items-center justify-center border border-neutral-300 bg-white px-3 text-sm text-neutral-700 outline-none transition-colors duration-100 data-pressed:duration-0 hover:bg-neutral-50 data-pressed:bg-neutral-100 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:focus-visible:outline-white"
					>
						Close first
					</Button.Root>
				</div>
			</Dialog.Content>
		</Dialog.Portal>
	{/snippet}
</Dialog.Root>

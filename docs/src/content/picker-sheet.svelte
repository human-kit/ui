<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Drawer } from '@human-kit/ui';

	type Props = {
		open?: boolean;
		title: string;
		/** The button that gets the focus when the sheet closes. */
		trigger: HTMLElement | null;
		/** Called when the user presses the Done button. */
		onDone?: () => void;
		/** The value is not complete, so only a swipe, `Escape` or a press outside closes the sheet. */
		doneDisabled?: boolean;
		children: Snippet;
	};

	let {
		open = $bindable(false),
		title,
		trigger,
		onDone,
		doneDisabled = false,
		children
	}: Props = $props();
</script>

<Drawer.Root bind:open triggerRef={trigger}>
	<Drawer.Portal>
		<Drawer.Overlay
			class="transition-[opacity,background-color] duration-[max(120ms,calc(var(--drawer-swipe-strength,1)*300ms))] ease-[cubic-bezier(0.32,0.72,0,1)] data-[state=closed]:opacity-0 data-[starting-style]:opacity-0 data-[swiping]:transition-none"
			style="background: rgb(0 0 0 / calc(0.5 * (1 - var(--drawer-swipe-progress))));"
		/>
		<!-- The focus starts at the day or the wheel that has it in the panel, not at the Done button. -->
		<Drawer.Content
			initialFocus="[data-date][tabindex='0'], [role='spinbutton']"
			class="flex max-h-[calc(100dvh-0.75rem)] flex-col border-t border-neutral-200 bg-white pb-[max(1rem,env(safe-area-inset-bottom))] outline-none transition-[translate] duration-[max(120ms,calc(var(--drawer-swipe-strength,1)*300ms))] ease-[cubic-bezier(0.32,0.72,0,1)] motion-safe:data-[state=closed]:[--drawer-closed:100%] motion-safe:data-[starting-style]:[--drawer-closed:100%] data-[swiping]:transition-none motion-reduce:transition-opacity motion-reduce:data-[state=closed]:opacity-0 motion-reduce:data-[starting-style]:opacity-0 dark:border-neutral-800 dark:bg-neutral-900"
			style="translate: 0 var(--drawer-closed, var(--drawer-swipe-movement-y));"
		>
			<div
				class="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-neutral-300 dark:bg-neutral-700"
			></div>
			<div class="mx-auto flex w-full max-w-md shrink-0 items-center justify-between ps-4 pe-2">
				<Drawer.Title class="text-base font-semibold text-neutral-900 dark:text-white">
					{title}
				</Drawer.Title>
				<Drawer.Close
					onclick={onDone}
					disabled={doneDisabled}
					class="inline-flex h-11 min-w-11 items-center justify-center px-3 text-base font-medium text-neutral-900 outline-none transition-colors duration-100 disabled:text-neutral-400 data-pressed:bg-neutral-100 data-pressed:duration-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-neutral-900 dark:text-white dark:disabled:text-neutral-600 dark:data-pressed:bg-neutral-800 dark:focus-visible:outline-white"
				>
					Done
				</Drawer.Close>
			</div>
			<!-- The panel stays as long as the sheet leaves: without an exit of its own it would go at
		     once, and the sheet would shrink to its title. -->
			<div
				class="mx-auto min-h-0 w-full max-w-md overflow-y-auto *:transition-[visibility] *:duration-[max(120ms,calc(var(--drawer-swipe-strength,1)*300ms))] *:data-[exiting]:invisible"
			>
				{@render children()}
			</div>
		</Drawer.Content>
	</Drawer.Portal>
</Drawer.Root>

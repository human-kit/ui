<script lang="ts">
	import { Button, Switch, Toolbar } from '@human-kit/ui';

	let hasSelection = $state(false);
	let count = $state({ inbox: 3, archive: 0, trash: 0 });

	function move(folder: 'archive' | 'trash') {
		count.inbox--;
		count[folder]++;
	}

	const itemClass =
		'h-8 pointer-coarse:h-10 px-3 text-sm text-neutral-700 outline-none transition-colors duration-100 hover:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 aria-disabled:hover:bg-transparent data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 data-[focus-visible=true]:-outline-offset-2 data-[focus-visible=true]:outline-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:data-[focus-visible=true]:outline-white';
</script>

<div class="flex flex-col items-center gap-4">
	<Toolbar.Root
		aria-label="Messages"
		class="flex items-center gap-0.5 border border-neutral-300 bg-white p-1 dark:border-neutral-700 dark:bg-neutral-900"
	>
		<Button.Root class={itemClass} onclick={() => count.inbox++}>New</Button.Root>
		<Toolbar.Separator class="mx-1 h-5 w-px bg-neutral-200 dark:bg-neutral-700" />
		<Toolbar.Group
			aria-label="Selected messages"
			disabled={!hasSelection || !count.inbox}
			class="flex gap-0.5 data-disabled:opacity-40"
		>
			<Button.Root class={itemClass} onclick={() => move('archive')}>Archive</Button.Root>
			<Button.Root class={itemClass} onclick={() => move('trash')}>Delete</Button.Root>
		</Toolbar.Group>
	</Toolbar.Root>

	<Switch.Root
		bind:checked={hasSelection}
		class="group inline-flex items-center gap-2 text-sm text-neutral-900 outline-none transition-opacity duration-100 data-pressed:opacity-60 data-pressed:duration-0 dark:text-white"
	>
		<span
			class="flex h-4.5 w-7.5 items-center border border-transparent bg-neutral-500 p-px group-data-checked:bg-neutral-900 dark:group-data-checked:bg-white group-data-[focus-visible=true]:outline-2 group-data-[focus-visible=true]:outline-offset-2 group-data-[focus-visible=true]:outline-neutral-900 group-data-[focus-visible=true]:outline-solid dark:group-data-[focus-visible=true]:outline-white"
		>
			<Switch.Thumb
				class="size-3.5 bg-white transition-[translate] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-data-checked:translate-x-3 rtl:group-data-checked:-translate-x-3 group-data-[focus-visible=true]:duration-0 motion-reduce:transition-none dark:bg-neutral-900"
			/>
		</span>
		A message is selected
	</Switch.Root>
	<p class="text-sm text-neutral-500 tabular-nums dark:text-neutral-400" aria-live="polite">
		Inbox {count.inbox}, archive {count.archive}, trash {count.trash}
	</p>
</div>

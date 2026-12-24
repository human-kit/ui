<script lang="ts">
	import { AlertDialog, Button } from '@human-kit/ui';

	let files = $state(['report.pdf', 'photo.png', 'notes.txt']);
	let selected = $state('');
	let open = $state(false);
	let heading = $state<HTMLElement | null>(null);
	let returnTo = $state<HTMLElement | null>(null);

	function ask(file: string, button: HTMLElement) {
		selected = file;
		returnTo = button;
		open = true;
	}

	function remove() {
		files = files.filter((file) => file !== selected);
		// The button of this file goes away: the focus goes to the heading.
		returnTo = heading;
	}

	const baseClass =
		'inline-flex h-8 pointer-coarse:h-10 items-center justify-center px-4 text-sm font-medium outline-none transition-colors duration-100 data-pressed:duration-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white';
	const buttonClass = `${baseClass} border border-neutral-300 text-neutral-900 hover:bg-neutral-50 data-pressed:bg-neutral-100 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:border-neutral-700 dark:text-white`;
</script>

<div class="w-full max-w-sm">
	<h3
		bind:this={heading}
		tabindex="-1"
		class="text-sm font-medium text-neutral-900 outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:text-white dark:focus-visible:outline-white"
	>
		{files.length} files
	</h3>
	<ul class="mt-2 divide-y divide-neutral-200 dark:divide-neutral-800">
		{#each files as file (file)}
			<li class="flex items-center justify-between py-2 text-sm text-neutral-900 dark:text-white">
				{file}
				<Button.Root
					class={buttonClass}
					aria-label="Delete {file}"
					onclick={(event) => ask(file, event.currentTarget)}
				>
					Delete
				</Button.Root>
			</li>
		{/each}
	</ul>
</div>

<AlertDialog.Root bind:open bind:triggerRef={returnTo}>
	<AlertDialog.Portal>
		<AlertDialog.Overlay
			class="bg-black/50 transition-opacity duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-120"
		/>
		<AlertDialog.Content
			class="w-80 max-w-[calc(100vw-2rem)] border border-neutral-200 bg-white p-6 outline-none transition-[opacity,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-120 motion-safe:data-starting-style:scale-97 motion-safe:data-ending-style:scale-97 dark:border-neutral-800 dark:bg-neutral-900"
		>
			<AlertDialog.Title class="text-lg font-semibold text-neutral-900 dark:text-white">
				Delete {selected}?
			</AlertDialog.Title>
			<AlertDialog.Description class="mt-2 text-sm text-neutral-600 dark:text-neutral-300">
				You cannot undo this.
			</AlertDialog.Description>
			<div class="mt-6 flex justify-end gap-2">
				<AlertDialog.Cancel class={buttonClass}>Cancel</AlertDialog.Cancel>
				<AlertDialog.Action
					onAction={remove}
					class="{baseClass} bg-red-600 text-white hover:bg-red-700 data-pressed:bg-red-800"
				>
					Delete
				</AlertDialog.Action>
			</div>
		</AlertDialog.Content>
	</AlertDialog.Portal>
</AlertDialog.Root>

<script lang="ts">
	import { Dropzone } from '@human-kit/ui';

	let names = $state<string[]>([]);
	let message = $state('');
</script>

<div class="flex w-full max-w-100 flex-col gap-3 text-sm text-neutral-900 dark:text-white">
	<Dropzone
		accept="image/*,.pdf"
		multiple
		onFilesPicked={(files) => {
			names = files.map((file) => file.name);
			message = `${files.length} files added`;
		}}
		onFilesRejected={(files) => (message = `${files.length} files are not images or PDF files`)}
		announcement={message}
		class="flex w-full flex-col items-center gap-1 border border-dashed border-neutral-400 px-4 py-10 text-center outline-none transition-[background-color,border-color] duration-100 data-pressed:bg-neutral-100 data-pressed:duration-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 data-drop-target:border-solid data-drop-target:bg-neutral-100 dark:border-neutral-600 dark:focus-visible:outline-white dark:data-pressed:bg-neutral-800 dark:data-drop-target:bg-neutral-800"
	>
		{#snippet children({ dragging })}
			<span class="font-medium"
				>{dragging ? 'Drop the files' : 'Choose files, or drop them here'}</span
			>
			<span class="text-xs text-neutral-600 dark:text-neutral-400">Images and PDF files</span>
		{/snippet}
	</Dropzone>
	<p class="break-words">{names.join(', ') || 'No files'}</p>
</div>

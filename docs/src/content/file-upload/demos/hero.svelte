<script lang="ts">
	import { FileUpload } from '@human-kit/ui';
	import type { UploadOptions } from '@human-kit/ui/file-upload';

	const failed: string[] = [];

	// Not a real server: it takes about two seconds, and refuses each PDF file one time.
	async function upload(file: File, { signal, onProgress }: UploadOptions) {
		for (let step = 1; step <= 20; step += 1) {
			await new Promise((resolve) => setTimeout(resolve, 100));
			signal.throwIfAborted();
			onProgress(step / 20);
			if (step === 12 && file.name.endsWith('.pdf') && !failed.includes(file.name)) {
				failed.push(file.name);
				throw new Error('the connection stopped');
			}
		}
	}

	const buttonClass =
		'inline-flex h-8 shrink-0 pointer-coarse:h-10 items-center justify-center border border-neutral-300 px-4 text-sm text-neutral-900 outline-none transition-[color,background-color,border-color,opacity] duration-100 data-pressed:duration-0 data-hovered:bg-neutral-100 data-pressed:bg-neutral-200 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:border-neutral-700 dark:text-white dark:data-hovered:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:focus-visible:outline-white';
	const iconClass =
		'flex size-8 shrink-0 items-center justify-center pointer-coarse:size-10 text-neutral-600 outline-none transition-[color,opacity] duration-100 hover:text-neutral-900 data-pressed:opacity-60 data-pressed:duration-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neutral-900 dark:text-neutral-300 dark:hover:text-white dark:focus-visible:outline-white';
</script>

{#snippet icon(path: string)}
	<svg viewBox="0 0 16 16" class="size-4" fill="none" aria-hidden="true">
		<path d={path} stroke="currentColor" stroke-width="1.5" />
	</svg>
{/snippet}

{#snippet fileName(name: string)}
	<!-- A long name is cut in the middle: the end and the extension stay. -->
	<span class="inline-flex max-w-full align-bottom whitespace-pre" dir="auto" title={name}>
		<span class="overflow-hidden text-ellipsis">{name.slice(0, -8)}</span><span class="shrink-0"
			>{name.slice(-8)}</span
		>
	</span>
{/snippet}

<FileUpload.Root
	{upload}
	accept="image/*,.pdf"
	maxSize={5_000_000}
	maxFiles={5}
	pasteAnywhere
	aria-label="Photos and documents"
	class="flex w-full max-w-100 flex-col gap-3"
>
	<FileUpload.Dropzone
		class="flex w-full flex-col items-center gap-1 border border-dashed border-neutral-400 px-4 py-8 text-center text-sm text-neutral-900 outline-none transition-[background-color,border-color] duration-100 data-pressed:bg-neutral-100 data-pressed:duration-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 data-drop-target:border-solid data-drop-target:bg-neutral-100 dark:border-neutral-600 dark:text-white dark:focus-visible:outline-white dark:data-pressed:bg-neutral-800 dark:data-drop-target:bg-neutral-800"
	>
		{#snippet children({ dragging })}
			<span class="font-medium"
				>{dragging ? 'Drop the files' : 'Choose files, or drop them here'}</span
			>
			<span class="text-xs text-neutral-600 dark:text-neutral-400">
				Images and PDF files, 5 files of 5 MB at most
			</span>
		{/snippet}
	</FileUpload.Dropzone>

	<FileUpload.Trigger capture="environment" class="{buttonClass} sm:hidden">
		Take a photo
	</FileUpload.Trigger>

	<FileUpload.Rejections class="text-sm text-red-600 dark:text-red-400" />

	<FileUpload.List class="flex flex-col gap-2">
		{#snippet children(file)}
			<FileUpload.Item
				{file}
				class="relative flex items-center gap-3 border border-neutral-200 p-2 dark:border-neutral-800"
			>
				<FileUpload.Preview class="size-10 shrink-0 object-cover">
					<span
						class="flex size-10 shrink-0 items-center justify-center bg-neutral-100 text-xs text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300"
						aria-hidden="true"
					>
						{file.name.split('.').at(-1)?.slice(0, 4).toUpperCase()}
					</span>
				</FileUpload.Preview>
				<span class="min-w-0 flex-1">
					<span class="block text-sm text-neutral-900 dark:text-white">
						{@render fileName(file.name)}
					</span>
					<FileUpload.ItemStatus
						class="block text-xs text-neutral-600 data-[status=error]:text-red-600 dark:text-neutral-400 dark:data-[status=error]:text-red-400"
					>
						{#snippet children({ text })}
							{text}{file.error instanceof Error ? `: ${file.error.message}` : ''}
						{/snippet}
					</FileUpload.ItemStatus>
				</span>
				<FileUpload.Retry class={iconClass}>
					{@render icon('M13 8a5 5 0 1 1-1.5-3.5M13 2v3h-3')}
				</FileUpload.Retry>
				<FileUpload.Remove class={iconClass}>{@render icon('m4 4 8 8m0-8-8 8')}</FileUpload.Remove>
				<FileUpload.Progress
					class="absolute inset-x-0 bottom-0 h-0.5 bg-neutral-200 dark:bg-neutral-800"
				>
					<span
						class="block h-full origin-left scale-x-(--file-progress) bg-neutral-900 transition-transform motion-reduce:transition-none rtl:origin-right dark:bg-white"
					></span>
				</FileUpload.Progress>
			</FileUpload.Item>
		{/snippet}
	</FileUpload.List>
</FileUpload.Root>

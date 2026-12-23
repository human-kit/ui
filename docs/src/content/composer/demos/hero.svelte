<script lang="ts">
	import {
		Composer,
		type ComposerContext,
		type ComposerSubmitDetail,
		type ComposerUploadOptions
	} from '@human-kit/ui/composer';
	import { toHTML } from '@human-kit/ui/composer/html';
	import Bold from '@lucide/svelte/icons/bold';
	import Code from '@lucide/svelte/icons/code';
	import Italic from '@lucide/svelte/icons/italic';
	import Link from '@lucide/svelte/icons/link';
	import List from '@lucide/svelte/icons/list';
	import ListOrdered from '@lucide/svelte/icons/list-ordered';
	import Paperclip from '@lucide/svelte/icons/paperclip';
	import Quote from '@lucide/svelte/icons/quote';
	import Redo2 from '@lucide/svelte/icons/redo-2';
	import RotateCw from '@lucide/svelte/icons/rotate-cw';
	import Send from '@lucide/svelte/icons/send';
	import SquareCode from '@lucide/svelte/icons/square-code';
	import Strikethrough from '@lucide/svelte/icons/strikethrough';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import Unlink from '@lucide/svelte/icons/unlink';
	import X from '@lucide/svelte/icons/x';

	let inline = $state(false);
	let composer = $state<ComposerContext>();
	let linkOpen = $state(false);
	let href = $state('');
	let sent = $state<{ id: number; html: string; images: string[] }[]>([]);

	// A fake upload: it reports progress for about a second, fails for a file named "fail",
	// and returns the image as a data URL.
	function upload(file: File, { onProgress, signal }: ComposerUploadOptions) {
		return new Promise<string>((resolve, reject) => {
			let progress = 0;
			const timer = setInterval(() => {
				progress += 0.2;
				onProgress(progress);
				if (progress < 1) return;
				clearInterval(timer);
				if (file.name.toLowerCase().includes('fail')) {
					reject(new Error('The server refused the file.'));
					return;
				}
				const reader = new FileReader();
				reader.onload = () => resolve(String(reader.result));
				reader.onerror = () => reject(reader.error);
				reader.readAsDataURL(file);
			}, 200);
			signal.addEventListener('abort', () => clearInterval(timer));
		});
	}

	function onSubmit(detail: ComposerSubmitDetail) {
		if (detail.uploading || (detail.isEmpty && detail.attachments.length === 0)) return;
		sent = [
			...sent,
			{
				id: Date.now(),
				html: toHTML(detail.value),
				images: detail.attachments.flatMap((attachment) => (attachment.url ? [attachment.url] : []))
			}
		];
		composer?.clear();
	}

	function openLink() {
		href = composer?.link.href ?? '';
		linkOpen = true;
	}

	function applyLink(event: SubmitEvent) {
		event.preventDefault();
		if (composer?.setLink(href)) linkOpen = false;
	}

	const control =
		'inline-flex size-8 items-center justify-center text-neutral-600 outline-none transition-colors hover:bg-neutral-100 data-[active=true]:bg-neutral-900 data-[active=true]:text-white data-[disabled=true]:opacity-40 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:data-[active=true]:bg-white dark:data-[active=true]:text-neutral-900 dark:data-[focus-visible=true]:outline-white';
</script>

<div class="flex w-full max-w-xl flex-col gap-3">
	{#if sent.length}
		<ul class="flex flex-col gap-2" aria-label="Sent messages">
			{#each sent as message (message.id)}
				<li
					class="composer-prose border border-neutral-200 bg-neutral-50 p-3 text-sm dark:border-neutral-800 dark:bg-neutral-900"
				>
					<!-- eslint-disable-next-line svelte/no-at-html-tags -- toHTML writes only the schema -->
					{@html message.html}
					{#each message.images as image, index (index)}
						<img src={image} alt="" class="mt-2 max-h-24" />
					{/each}
				</li>
			{/each}
		</ul>
	{/if}

	<Composer.Root
		bind:context={composer}
		placeholder="Write a message. Press Enter to send."
		submitOn="enter"
		maxLength={500}
		{upload}
		attachmentMode={inline ? 'inline' : 'attachments'}
		{onSubmit}
		class="flex flex-col border border-neutral-300 bg-white focus-within:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-950 dark:focus-within:border-white"
	>
		{#snippet children(editor)}
			<Composer.Toolbar
				aria-label="Formatting"
				class="flex flex-wrap items-center gap-0.5 border-b border-neutral-200 p-1 dark:border-neutral-800"
			>
				<Composer.Toggle mark="bold" aria-label="Bold" class={control}
					><Bold size={16} /></Composer.Toggle
				>
				<Composer.Toggle mark="italic" aria-label="Italic" class={control}>
					<Italic size={16} />
				</Composer.Toggle>
				<Composer.Toggle mark="strike" aria-label="Strikethrough" class={control}>
					<Strikethrough size={16} />
				</Composer.Toggle>
				<Composer.Toggle mark="code" aria-label="Code" class={control}
					><Code size={16} /></Composer.Toggle
				>
				<Composer.Button
					aria-label="Link"
					aria-expanded={linkOpen}
					disabled={!editor.link.canSet}
					onPress={openLink}
					class={control}
				>
					<Link size={16} />
				</Composer.Button>
				<Composer.Button command="unlink" aria-label="Remove link" class={control}>
					<Unlink size={16} />
				</Composer.Button>
				<Composer.Toggle node="bulletList" aria-label="Bulleted list" class={control}>
					<List size={16} />
				</Composer.Toggle>
				<Composer.Toggle node="orderedList" aria-label="Numbered list" class={control}>
					<ListOrdered size={16} />
				</Composer.Toggle>
				<Composer.Toggle node="blockquote" aria-label="Quote" class={control}>
					<Quote size={16} />
				</Composer.Toggle>
				<Composer.Toggle node="codeBlock" aria-label="Code block" class={control}>
					<SquareCode size={16} />
				</Composer.Toggle>
				<Composer.Button command="undo" aria-label="Undo" class={control}
					><Undo2 size={16} /></Composer.Button
				>
				<Composer.Button command="redo" aria-label="Redo" class={control}
					><Redo2 size={16} /></Composer.Button
				>
				<Composer.UploadTrigger aria-label="Attach an image" class={control}>
					<Paperclip size={16} />
				</Composer.UploadTrigger>
			</Composer.Toolbar>

			{#if linkOpen}
				<form
					class="flex items-center gap-2 border-b border-neutral-200 p-2 text-sm dark:border-neutral-800"
					onsubmit={applyLink}
				>
					<input
						bind:value={href}
						type="url"
						placeholder="https://example.com"
						aria-label="Link URL"
						class="min-w-0 flex-1 border border-neutral-300 bg-transparent px-2 py-1 dark:border-neutral-700"
					/>
					<button type="submit" class="border border-neutral-300 px-2 py-1 dark:border-neutral-700">
						Apply
					</button>
					<button
						type="button"
						class="px-2 py-1"
						onclick={() => {
							linkOpen = false;
							editor.focus();
						}}
					>
						Cancel
					</button>
				</form>
			{/if}

			<Composer.Content
				aria-label="Message"
				class="composer-prose max-h-64 min-h-24 overflow-y-auto p-3 text-sm text-neutral-900 outline-none dark:text-neutral-100"
			/>

			<Composer.Attachments class="flex flex-wrap gap-2 px-3 data-[empty=true]:hidden">
				{#snippet children({ attachments, remove, retry })}
					{#each attachments as attachment (attachment.id)}
						<div
							class="relative flex w-32 flex-col gap-1 border border-neutral-200 p-1 text-xs dark:border-neutral-800"
						>
							{#if attachment.previewUrl}
								<img src={attachment.previewUrl} alt="" class="h-16 w-full object-cover" />
							{/if}
							<span class="truncate">{attachment.name}</span>
							{#if attachment.status === 'uploading'}
								<progress
									value={attachment.progress}
									max="1"
									class="h-1 w-full"
									aria-label="Upload of {attachment.name}"
								></progress>
							{:else if attachment.status === 'error'}
								<button
									type="button"
									class="inline-flex items-center gap-1 text-red-700 dark:text-red-400"
									onclick={() => retry(attachment.id)}
								>
									<RotateCw size={12} /> Retry
								</button>
							{/if}
							<button
								type="button"
								aria-label="Remove {attachment.name}"
								class="absolute top-1 right-1 bg-white/90 p-0.5 pointer-coarse:after:absolute pointer-coarse:after:top-1/2 pointer-coarse:after:left-1/2 pointer-coarse:after:size-6 pointer-coarse:after:-translate-1/2 pointer-coarse:after:content-[''] dark:bg-neutral-900/90"
								onclick={() => remove(attachment.id)}
							>
								<X size={12} />
							</button>
						</div>
					{/each}
				{/snippet}
			</Composer.Attachments>

			<div class="flex items-center justify-between gap-2 p-2 text-xs text-neutral-500">
				<label class="inline-flex items-center gap-1.5">
					<input type="checkbox" bind:checked={inline} />
					Images in the text
				</label>
				<span class="ml-auto tabular-nums">{editor.characterCount} / {editor.maxLength}</span>
				<!-- Composer.Button, and not a plain button: a press on it keeps the focus in the editor, thus the keyboard of a phone stays up. -->
				<Composer.Button
					aria-label="Send"
					disabled={editor.uploading}
					class="inline-flex size-8 items-center justify-center bg-neutral-900 text-white aria-disabled:opacity-40 dark:bg-white dark:text-neutral-900"
					onPress={() => editor.submit()}
				>
					<Send size={16} />
				</Composer.Button>
			</div>
		{/snippet}
	</Composer.Root>
</div>

<style>
	:global(.composer-prose p[data-placeholder]:first-child::before) {
		content: attr(data-placeholder);
		float: left;
		height: 0;
		pointer-events: none;
		color: var(--color-neutral-400);
	}
	:global(.composer-prose :where(p, ul, ol, blockquote, pre) + :where(p, ul, ol, blockquote, pre)) {
		margin-top: 0.5rem;
	}
	:global(.composer-prose ul) {
		list-style: disc;
		padding-left: 1.25rem;
	}
	:global(.composer-prose ol) {
		list-style: decimal;
		padding-left: 1.25rem;
	}
	:global(.composer-prose blockquote) {
		border-left: 2px solid var(--color-neutral-300);
		padding-left: 0.75rem;
		color: var(--color-neutral-600);
	}
	:global(.composer-prose pre) {
		background: var(--color-neutral-100);
		padding: 0.5rem;
		font-family: var(--font-mono);
		white-space: pre-wrap;
	}
	:global(.composer-prose code) {
		font-family: var(--font-mono);
		font-size: 0.9em;
	}
	:global(.composer-prose a) {
		text-decoration: underline;
	}
	:global(.composer-prose img) {
		display: inline-block;
		max-height: 8rem;
	}
	:global(.composer-prose [data-composer-upload-placeholder] img) {
		max-height: 4rem;
		opacity: 0.5;
	}
	:global(.dark .composer-prose pre) {
		background: var(--color-neutral-900);
	}
</style>

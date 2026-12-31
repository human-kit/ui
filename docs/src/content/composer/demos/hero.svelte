<script lang="ts">
	import { Button, Input, Progress, Separator } from '@human-kit/ui';
	import {
		Composer,
		type ComposerAttachment,
		type ComposerContext,
		type ComposerFileRejection,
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

	const marks = [
		{ mark: 'bold', label: 'Bold', Icon: Bold },
		{ mark: 'italic', label: 'Italic', Icon: Italic },
		{ mark: 'strike', label: 'Strikethrough', Icon: Strikethrough },
		{ mark: 'code', label: 'Code', Icon: Code }
	] as const;
	const blocks = [
		{ node: 'bulletList', label: 'Bulleted list', Icon: List },
		{ node: 'orderedList', label: 'Numbered list', Icon: ListOrdered },
		{ node: 'blockquote', label: 'Quote', Icon: Quote },
		{ node: 'codeBlock', label: 'Code block', Icon: SquareCode }
	] as const;

	let composer = $state<ComposerContext>();
	let sent = $state<{ id: number; html: string; images: string[] }[]>([]);

	// The counter shows only when it helps: for the last 50 characters.
	const nearLimit = $derived((composer?.remaining ?? Infinity) <= 50);
	const status = $derived.by(() => {
		if (composer?.failed) return 'An upload failed. Retry it or remove it to send the message.';
		if (composer?.uploading) return 'Uploading.';
		if (composer?.remaining === 0) return 'You are at the character limit.';
		return nearLimit ? 'You are near the character limit.' : '';
	});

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
		if (detail.isEmpty) return;
		sent = [
			...sent,
			{
				id: Date.now(),
				html: detail.text.trim() ? toHTML(detail.value) : '',
				images: detail.attachments.flatMap((attachment) => attachment.url ?? [])
			}
		];
		composer?.clear();
		refused = [];
	}

	// Why the composer did not take a file, on screen until the next file or change of the text.
	let refused = $state<ComposerFileRejection[]>([]);
	let fileCount = 0;

	// The files that the composer takes from the same paste or drop come right after this call.
	// The notice shows later, thus they do not take it away.
	function onReject(rejections: ComposerFileRejection[]) {
		queueMicrotask(() => (refused = rejections));
	}

	// The middle of a long name goes, thus the notice stays in its room. Its title and the
	// announcement of the composer have the full name.
	function shorten(name: string) {
		const letters = [...name];
		if (letters.length <= 28) return name;
		return `${letters.slice(0, 16).join('')}…${letters.slice(-10).join('')}`;
	}

	function onAttachmentsChange(attachments: ComposerAttachment[]) {
		if (attachments.length > fileCount) refused = [];
		fileCount = attachments.length;
	}

	let linkOpen = $state(false);
	let linkInvalid = $state(false);
	let href = $state('');

	function toggleLink() {
		if (linkOpen) return closeLink();
		href = composer?.link.href ?? '';
		linkInvalid = false;
		linkOpen = true;
	}

	function closeLink() {
		linkOpen = false;
		composer?.focus();
	}

	function applyLink(event: SubmitEvent) {
		event.preventDefault();
		if (composer?.setLink(href)) closeLink();
		else linkInvalid = true;
	}

	let attachmentList = $state<HTMLDivElement | null>(null);

	// The button goes away with its card. If it had the focus, the editor takes it.
	function removeAttachment(id: string, remove: (id: string) => void) {
		const focused = attachmentList?.contains(document.activeElement);
		remove(id);
		if (focused) composer?.focus();
	}

	function describe(attachment: ComposerAttachment) {
		if (attachment.status === 'error') return 'Upload failed';
		if (attachment.status === 'done') return `${Math.ceil(attachment.size / 1024)} KB`;
		return `Uploading ${Math.round(attachment.progress * 100)}%`;
	}

	// 32px for a mouse, 40px for a finger.
	const button =
		'inline-flex size-8 shrink-0 items-center justify-center outline-none transition-colors duration-100 data-pressed:duration-0 pointer-coarse:size-10 data-focus-visible:outline-2 data-focus-visible:outline-solid data-focus-visible:-outline-offset-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white';
	const quiet = `${button} text-neutral-600 hover:bg-neutral-100 data-pressed:bg-neutral-200 data-disabled:bg-transparent data-disabled:text-neutral-400 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:data-disabled:bg-transparent dark:data-disabled:text-neutral-600`;
	const tool = `${quiet} data-active:bg-neutral-100 data-active:text-neutral-900 data-active:inset-shadow-[0_-2px_0_currentColor] dark:data-active:bg-neutral-800 dark:data-active:text-white`;
	const send = `${button} bg-neutral-900 text-white hover:bg-neutral-700 data-pressed:bg-neutral-600 data-disabled:bg-transparent data-disabled:text-neutral-400 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200 dark:data-pressed:bg-neutral-300 dark:data-disabled:bg-transparent dark:data-disabled:text-neutral-600`;
	const line = 'mx-1 h-5 w-px shrink-0 bg-neutral-200 dark:bg-neutral-800';
</script>

<div class="relative flex w-full max-w-2xl flex-col gap-3 pb-9 sm:pb-5">
	{#if sent.length}
		<ul class="m-0 flex list-none flex-col items-end gap-2 p-0" aria-label="Sent messages">
			{#each sent as message (message.id)}
				<li
					class="flex max-w-[85%] flex-col gap-2 bg-neutral-100 px-3 py-2 text-sm text-neutral-900 transition-[opacity,translate] duration-200 motion-reduce:transition-none starting:translate-y-2 starting:opacity-0 dark:bg-neutral-800 dark:text-neutral-100"
				>
					{#if message.html}
						<div class="composer-prose">
							<!-- eslint-disable-next-line svelte/no-at-html-tags -- toHTML writes only the schema -->
							{@html message.html}
						</div>
					{/if}
					{#each message.images as image, index (index)}
						<img src={image} alt="" class="max-h-40 max-w-full self-start" />
					{/each}
				</li>
			{/each}
		</ul>
	{/if}

	<Composer.Root
		bind:context={composer}
		placeholder="Write a message"
		submitOn="enter"
		maxLength={500}
		{upload}
		{onSubmit}
		{onReject}
		{onAttachmentsChange}
		onValueChange={() => (refused = [])}
		class="flex flex-col border border-neutral-300 bg-white transition-colors data-focused:border-neutral-500 dark:border-neutral-700 dark:bg-neutral-950 dark:data-focused:border-neutral-400"
	>
		{#snippet children(editor)}
			<Composer.Content
				aria-label="Message"
				onfocus={() => (linkOpen = false)}
				class="composer-prose max-h-[min(16rem,40dvh)] min-h-16 overflow-y-auto px-3 pt-3 pb-2 text-base pointer-coarse:text-[16px] text-neutral-900 outline-none sm:text-sm pointer-coarse:px-4 dark:text-neutral-100"
			/>

			<Composer.Attachments
				bind:element={attachmentList}
				role="group"
				aria-label="Attachments"
				class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,13rem),1fr))] gap-1 px-1 pb-1 data-empty:hidden"
			>
				{#snippet children({ attachments, remove, retry })}
					{#each attachments as attachment (attachment.id)}
						{@const failed = attachment.status === 'error'}
						<div
							class={[
								'relative flex h-12 min-w-0 items-center border text-xs',
								failed
									? 'border-red-600 dark:border-red-400'
									: 'border-neutral-200 dark:border-neutral-800'
							]}
						>
							{#if attachment.previewUrl}
								<img src={attachment.previewUrl} alt="" class="h-full w-12 shrink-0 object-cover" />
							{/if}
							<div class="flex min-w-0 flex-1 flex-col px-2">
								<span class="truncate text-neutral-900 dark:text-white">{attachment.name}</span>
								<span
									class={[
										'truncate tabular-nums',
										failed
											? 'text-red-700 dark:text-red-400'
											: 'text-neutral-500 dark:text-neutral-400'
									]}
								>
									{describe(attachment)}
								</span>
							</div>
							{#if failed}
								<Composer.Button
									aria-label="Retry {attachment.name}"
									onPress={() => retry(attachment.id)}
									class={quiet}
								>
									<RotateCw size={16} />
								</Composer.Button>
							{/if}
							<Composer.Button
								aria-label="Remove {attachment.name}"
								onPress={() => removeAttachment(attachment.id, remove)}
								class={quiet}
							>
								<X size={16} />
							</Composer.Button>
							{#if attachment.status === 'uploading'}
								<Progress.Root
									value={attachment.progress}
									max={1}
									aria-label="Upload of {attachment.name}"
									class="absolute inset-x-0 bottom-0"
								>
									<Progress.Track class="h-0.5 bg-neutral-200 dark:bg-neutral-800">
										<Progress.Indicator
											class="bg-neutral-900 transition-[width] duration-200 motion-reduce:transition-none dark:bg-white"
										/>
									</Progress.Track>
								</Progress.Root>
							{/if}
						</div>
					{/each}
				{/snippet}
			</Composer.Attachments>

			{#if linkOpen}
				<form
					class="flex flex-wrap items-center gap-1 border-t border-neutral-200 p-1 dark:border-neutral-800"
					onsubmit={applyLink}
				>
					<Input
						bind:value={href}
						autofocus
						inputmode="url"
						autocapitalize="none"
						autocomplete="off"
						enterkeyhint="done"
						placeholder="example.com"
						aria-label="Link URL"
						aria-describedby={linkInvalid ? 'composer-link-error' : undefined}
						invalid={linkInvalid}
						oninput={() => (linkInvalid = false)}
						onkeydown={(event) => event.key === 'Escape' && closeLink()}
						class="h-8 min-w-0 flex-1 border border-transparent bg-transparent px-2 text-base pointer-coarse:text-[16px] text-neutral-900 outline-none placeholder:text-neutral-500 data-focused:border-neutral-500 data-invalid:border-red-600 sm:text-sm pointer-coarse:h-10 pointer-coarse:px-3 dark:text-white dark:placeholder:text-neutral-400 dark:data-focused:border-neutral-400 dark:data-invalid:border-red-400"
					/>
					{#if editor.link.active}
						<Composer.Button
							command="unlink"
							aria-label="Remove link"
							onPress={closeLink}
							class={quiet}
						>
							<Unlink size={16} />
						</Composer.Button>
					{/if}
					<Button.Root
						type="submit"
						class="h-8 border border-neutral-300 px-3 text-sm text-neutral-900 outline-none transition-colors duration-100 hover:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-neutral-900 pointer-coarse:h-10 dark:border-neutral-700 dark:text-white dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:focus-visible:outline-white"
					>
						Apply
					</Button.Root>
					{#if linkInvalid}
						<span
							id="composer-link-error"
							role="alert"
							class="w-full px-2 pb-1 text-xs text-red-700 pointer-coarse:px-3 dark:text-red-400"
						>
							This is not a link. Try example.com.
						</span>
					{/if}
				</form>
			{/if}

			<div class="flex items-center p-1">
				<Composer.UploadTrigger aria-label="Attach an image" class={quiet}>
					<Paperclip size={16} />
				</Composer.UploadTrigger>
				<Separator decorative orientation="vertical" class={line} />

				<!-- One line at each width. When the tools do not fit, the line scrolls. On a phone, its
				     width ends in the middle of a 40px tool, so the reader sees that there are more. -->
				<div class="flex min-w-0 flex-1">
					<Composer.Toolbar
						aria-label="Formatting"
						class="flex items-center overflow-x-auto overscroll-x-contain [scrollbar-width:none] pointer-coarse:w-[calc(round(down,100%-2rem,2.5rem)+1.5rem)]"
					>
						{#each marks as { mark, label, Icon } (mark)}
							<Composer.Toggle {mark} aria-label={label} class={tool}>
								<Icon size={16} />
							</Composer.Toggle>
						{/each}
						<Composer.Button
							aria-label={editor.link.active ? 'Edit link' : 'Link'}
							aria-expanded={linkOpen}
							disabled={!editor.link.canSet}
							onPress={toggleLink}
							class={tool}
						>
							<Link size={16} />
						</Composer.Button>
						<Separator decorative orientation="vertical" class="{line} pointer-coarse:hidden" />
						{#each blocks as { node, label, Icon } (node)}
							<Composer.Toggle {node} aria-label={label} class={tool}>
								<Icon size={16} />
							</Composer.Toggle>
						{/each}
						<Separator decorative orientation="vertical" class="{line} pointer-coarse:hidden" />
						<Composer.Button command="undo" aria-label="Undo" class={quiet}>
							<Undo2 size={16} />
						</Composer.Button>
						<Composer.Button command="redo" aria-label="Redo" class={quiet}>
							<Redo2 size={16} />
						</Composer.Button>
					</Composer.Toolbar>
					<Separator
						decorative
						orientation="vertical"
						class="{line} ms-0 self-center not-pointer-coarse:hidden"
					/>
				</div>

				{#if nearLimit}
					<span
						class={[
							'px-2 text-xs tabular-nums',
							editor.remaining === 0
								? 'font-medium text-red-700 dark:text-red-400'
								: 'text-neutral-500 dark:text-neutral-400'
						]}
					>
						{editor.remaining} <span class="sr-only">characters left</span>
					</span>
				{/if}
				<Composer.Button
					aria-label="Send"
					disabled={editor.isEmpty || editor.uploading || editor.failed}
					onPress={() => editor.submit()}
					class={send}
				>
					<Send size={16} />
				</Composer.Button>
			</div>
		{/snippet}
	</Composer.Root>
	<!-- In room that is always there (two lines on a phone), thus it moves and covers nothing.
	     No role: the composer already announces the text. -->
	{#if refused.length}
		{@const [{ file, message }] = refused}
		<p
			title={message}
			class="absolute inset-x-0 bottom-0 m-0 line-clamp-2 h-8 text-xs wrap-anywhere text-red-700 sm:line-clamp-1 sm:h-4 dark:text-red-400"
		>
			{message.replace(file.name, () => shorten(file.name))}{refused.length > 1
				? ` (and ${refused.length - 1} more)`
				: ''}
		</p>
	{/if}
	<span class="sr-only" role="status">{status}</span>
</div>

<style>
	:global {
		.composer-prose {
			:where(p, ul, ol, li, blockquote, pre) {
				margin: 0;
			}
			:where(p, ul, ol, blockquote, pre) + :where(p, ul, ol, blockquote, pre) {
				margin-top: 0.5rem;
			}
			p[data-placeholder]:first-child::before {
				content: attr(data-placeholder);
				float: inline-start;
				width: 100%;
				height: 1lh;
				margin-bottom: -1lh;
				overflow: hidden;
				text-overflow: ellipsis;
				white-space: nowrap;
				pointer-events: none;
				opacity: 0.6;
			}
			ul,
			ol {
				list-style: disc;
				padding: 0;
				padding-inline-start: 1.25rem;
			}
			ol {
				list-style: decimal;
			}
			li + li {
				margin-top: 0.25rem;
			}
			blockquote {
				border-inline-start: 2px solid color-mix(in oklab, currentColor 30%, transparent);
				padding-inline-start: 0.75rem;
			}
			pre,
			:not(pre) > code {
				background: color-mix(in oklab, currentColor 8%, transparent);
				font-family: var(--font-mono);
				font-size: 0.9em;
			}
			pre {
				padding: 0.5rem;
				white-space: pre-wrap;
			}
			:not(pre) > code {
				padding: 0.125em 0.25em;
			}
			a {
				text-decoration: underline;
				text-underline-offset: 2px;
			}
		}
	}
</style>

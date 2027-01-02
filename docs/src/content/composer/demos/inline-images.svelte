<script lang="ts">
	import { Switch } from '@human-kit/ui';
	import {
		Composer,
		type ComposerAttachment,
		type ComposerContext,
		type ComposerFileRejection
	} from '@human-kit/ui/composer';
	import Paperclip from '@lucide/svelte/icons/paperclip';
	import X from '@lucide/svelte/icons/x';

	let composer = $state<ComposerContext>();
	let inline = $state(true);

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

	// An inline image goes into the document when its upload ends, and it adds no text.
	let text = '';
	function onValueChange() {
		const next = composer?.text.replaceAll('\n', '') ?? '';
		if (next !== text) refused = [];
		text = next;
	}

	// A fake upload: after a second, the file is on the "server".
	async function upload(file: File) {
		await new Promise((resolve) => setTimeout(resolve, 1000));
		return URL.createObjectURL(file);
	}

	// An image for a reader who has none at hand.
	const sample =
		'<svg xmlns="http://www.w3.org/2000/svg" width="160" height="96"><path fill="#a3a3a3" d="M0 0h160v96H0z"/><circle cx="120" cy="30" r="12" fill="#fff"/><path fill="#404040" d="m0 96 56-60 40 40 20-20 44 40z"/></svg>';

	function addSample() {
		composer?.uploadFiles([new File([sample], 'sample.svg', { type: 'image/svg+xml' })]);
	}

	const button =
		'inline-flex h-8 min-w-8 shrink-0 items-center justify-center text-sm text-neutral-600 outline-none transition-colors duration-100 hover:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 pointer-coarse:h-10 pointer-coarse:min-w-10 data-focus-visible:outline-2 data-focus-visible:outline-solid data-focus-visible:-outline-offset-2 data-focus-visible:outline-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:data-focus-visible:outline-white';
</script>

<div class="relative flex w-full max-w-xl flex-col gap-3 pb-9 sm:pb-5">
	<div class="flex items-center gap-2">
		<Switch.Root
			id="composer-inline"
			checked={inline}
			onCheckedChange={(next) => (inline = next)}
			class="touch-target group inline-flex h-4.5 w-7.5 shrink-0 cursor-pointer items-center border border-neutral-500 bg-neutral-500 p-0.5 outline-none transition-colors data-[checked=true]:border-neutral-900 data-[checked=true]:bg-neutral-900 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 dark:data-[checked=true]:border-white dark:data-[checked=true]:bg-white dark:data-[focus-visible=true]:outline-white"
		>
			<Switch.Thumb
				class="block size-3 bg-white transition-transform group-data-[checked=true]:translate-x-3 motion-reduce:transition-none rtl:group-data-[checked=true]:-translate-x-3 dark:bg-neutral-900"
			/>
		</Switch.Root>
		<label
			for="composer-inline"
			class="cursor-pointer text-sm text-neutral-900 select-none pointer-coarse:py-2.5 dark:text-white"
		>
			Put images in the text
		</label>
	</div>

	<Composer.Root
		bind:context={composer}
		placeholder="Write a comment"
		{upload}
		{onReject}
		{onAttachmentsChange}
		{onValueChange}
		attachmentMode={inline ? 'inline' : 'attachments'}
		class="flex flex-col border border-neutral-300 bg-white transition-colors data-focused:border-neutral-500 dark:border-neutral-700 dark:bg-neutral-950 dark:data-focused:border-neutral-400"
	>
		<Composer.Content
			aria-label="Comment"
			class="inline-images max-h-[min(16rem,40dvh)] min-h-16 overflow-y-auto px-3 pt-3 pb-2 text-base pointer-coarse:text-[16px] text-neutral-900 outline-none sm:text-sm pointer-coarse:px-4 dark:text-neutral-100"
		/>
		<Composer.Attachments
			role="group"
			aria-label="Attachments"
			class="flex flex-wrap gap-1 px-1 pb-1 data-empty:hidden"
		>
			{#snippet children({ attachments, remove })}
				<!-- An inline image shows its own placeholder in the text. -->
				{#each attachments.filter((item) => !item.inline) as attachment (attachment.id)}
					<div class="flex border border-neutral-200 dark:border-neutral-800">
						<img
							src={attachment.previewUrl}
							alt={attachment.name}
							class={['h-16', attachment.status === 'uploading' && 'opacity-50']}
						/>
						<Composer.Button
							aria-label="Remove {attachment.name}"
							onPress={(editor) => {
								remove(attachment.id);
								editor.focus();
							}}
							class={button}
						>
							<X size={16} />
						</Composer.Button>
					</div>
				{/each}
			{/snippet}
		</Composer.Attachments>
		<div class="flex items-center p-1">
			<Composer.UploadTrigger aria-label="Attach an image" class={button}>
				<Paperclip size={16} />
			</Composer.UploadTrigger>
			<Composer.Button onPress={addSample} class="{button} px-2">
				Add a sample image
			</Composer.Button>
		</div>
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
</div>

<style>
	:global {
		.inline-images {
			p {
				margin: 0;
			}
			p + p {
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
			img {
				display: inline-block;
				max-height: 6rem;
			}
			[data-composer-upload-placeholder] img {
				opacity: 0.5;
			}
		}
	}
</style>

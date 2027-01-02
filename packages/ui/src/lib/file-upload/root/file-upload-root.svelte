<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import { readable } from 'svelte/store';
	import { localize } from '../../internal/localized-strings.js';
	import { useLocaleContextOptional } from '../../locale-provider/context.js';
	import { onFormReset } from '../../primitives/form-reset.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';
	import { statusOf } from '../../primitives/upload-queue.svelte.js';
	import type { FileUploadRootProps, UploadFile } from '../types.js';
	import { setFileUpload } from './context.js';
	import { FileUploadState } from './file-upload-state.svelte.js';

	/**
	 * FileUpload.Root — a list of files that the user adds, with their uploads.
	 *
	 * The library sends nothing: `upload` is your function. Without it, the files go to the server
	 * with the form around the component.
	 */
	let {
		files: filesProp = $bindable(),
		defaultFiles,
		upload,
		autoUpload = true,
		concurrency,
		accept,
		maxSize,
		maxFiles = Infinity,
		validate,
		disabled = false,
		name,
		getValue = (file) => file.url,
		pasteAnywhere = false,
		onFilesChange,
		onReject,
		onRemove,
		onUploadEnd,
		class: className,
		children,
		element = $bindable(),
		...props
	}: FileUploadRootProps = $props();

	const keptFiles = keptProp(
		() => [props.valueOf(), props],
		'files',
		() => filesProp,
		(next) => (filesProp = next)
	);

	const locale = useLocaleContextOptional()?.locale ?? readable<string | undefined>(undefined);

	let own = $state.raw<UploadFile[]>(untrack(() => defaultFiles ?? []));
	let root = $state.raw<HTMLDivElement | null>(null);
	let fileInput = $state.raw<HTMLInputElement | null>(null);

	const uploads = new FileUploadState({
		get files() {
			return keptFiles.value ?? own;
		},
		set files(next) {
			own = next;
			keptFiles.value = next;
			onFilesChange?.(next);
		},
		get upload() {
			return upload;
		},
		get autoUpload() {
			return autoUpload;
		},
		get concurrency() {
			return concurrency;
		},
		get accept() {
			return accept;
		},
		get maxSize() {
			return maxSize;
		},
		get maxFiles() {
			return maxFiles;
		},
		get validate() {
			return validate;
		},
		get disabled() {
			return disabled;
		},
		get locale() {
			return $locale;
		},
		get root() {
			return root;
		},
		get onReject() {
			return onReject;
		},
		get onRemove() {
			return onRemove;
		},
		get onUploadEnd() {
			return onUploadEnd;
		},
		text: (table, params) => localize($locale, table, params)
	});
	setFileUpload(uploads);
	onDestroy(uploads.destroy);

	// The parent can take a file out of the list too.
	$effect(() => {
		void uploads.files;
		untrack(uploads.sync);
	});

	// With no `upload` the form sends the files: an input can take them from a script.
	const unsent = $derived(
		uploads.files.flatMap((item) => (item.file && statusOf(item) !== 'done' ? [item.file] : []))
	);
	$effect(() => {
		if (!fileInput) return;
		const transfer = new DataTransfer();
		for (const file of unsent) transfer.items.add(file);
		fileInput.files = transfer.files;
	});

	$effect(() => {
		if (!root) return;
		onFormReset(root, () => {
			uploads.clear();
			uploads.clearRejections();
			if (defaultFiles?.length) {
				own = defaultFiles;
				keptFiles.value = defaultFiles;
			}
		});
	});

	// The drop zone has its own paste, for the time that it has the focus.
	function paste(event: ClipboardEvent) {
		const data = event.clipboardData;
		if (event.defaultPrevented || disabled || !data?.files.length) return;
		// A copy from an office program has the text and a picture of it: a text field wants the text.
		const target = event.target as HTMLElement;
		const writes = !!target.closest?.('input, textarea, [contenteditable]');
		if (writes && data.types.includes('text/plain')) return;
		event.preventDefault();
		uploads.add(data.files);
	}
	$effect(() => {
		const target: HTMLElement | null = pasteAnywhere ? document.documentElement : root;
		target?.addEventListener('paste', paste);
		return () => target?.removeEventListener('paste', paste);
	});
</script>

<div
	role={props['aria-label'] || props['aria-labelledby'] ? 'group' : undefined}
	{...props}
	bind:this={() => root, (node) => (root = element = node)}
	class={className}
	data-file-upload-root="true"
	data-empty={uploads.files.length === 0 || undefined}
	data-uploading={uploads.isUploading || undefined}
	data-error={uploads.hasError || undefined}
	data-full={uploads.isFull || undefined}
	data-disabled={disabled || undefined}
>
	{@render children?.(uploads)}
	{#if name}
		{#if !upload}
			<input
				bind:this={fileInput}
				type="file"
				{name}
				multiple
				hidden
				tabindex="-1"
				aria-hidden="true"
				disabled={disabled || unsent.length === 0}
			/>
		{/if}
		{#each uploads.files as file (file.id)}
			{@const value = statusOf(file) === 'done' ? getValue(file) : undefined}
			{#if value !== undefined}<input type="hidden" {name} {value} {disabled} />{/if}
		{/each}
	{/if}
</div>

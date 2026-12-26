<script lang="ts">
	import {
		FILE_UPLOAD_CANCELED,
		FILE_UPLOAD_DONE,
		FILE_UPLOAD_ERROR,
		FILE_UPLOAD_QUEUED,
		FILE_UPLOAD_UPLOADING
	} from '../../internal/localized-strings.js';
	import { formatFileSize } from '../../primitives/files.js';
	import { statusOf } from '../../primitives/upload-queue.svelte.js';
	import { useFileItem, useFileUpload } from '../root/context.js';
	import type { FileUploadItemStatusProps } from '../types.js';

	/** FileUpload.ItemStatus — the size of the file and its status: "1.2 MB · Uploading 40%". */
	let {
		children,
		class: className,
		element = $bindable(),
		...props
	}: FileUploadItemStatusProps = $props();

	const TEXTS = {
		ready: undefined,
		queued: FILE_UPLOAD_QUEUED,
		uploading: FILE_UPLOAD_UPLOADING,
		done: FILE_UPLOAD_DONE,
		error: FILE_UPLOAD_ERROR,
		canceled: FILE_UPLOAD_CANCELED
	};

	const { source } = useFileUpload('ItemStatus');
	const item = useFileItem('ItemStatus');
	const status = $derived(statusOf(item.file));
	const progress = $derived(item.file.progress ?? null);
	const percent = $derived(
		status === 'uploading' && progress !== null
			? new Intl.NumberFormat(source.locale ?? 'en', { style: 'percent' }).format(progress)
			: ''
	);
	const text = $derived.by(() => {
		const label = TEXTS[status];
		// A file that was on the server before is not news.
		const state = label && (status !== 'done' || item.file.file) ? source.text(label) : '';
		const size = item.file.size === undefined ? '' : formatFileSize(item.file.size, source.locale);
		return [size, `${state} ${percent}`.trim()].filter(Boolean).join(' · ');
	});
</script>

<span
	{...props}
	bind:this={element}
	class={className}
	data-file-upload-item-status="true"
	data-status={status}
>
	{#if children}{@render children({ status, progress, text })}{:else}{text}{/if}
</span>

<script lang="ts">
	import { FILE_UPLOAD_PROGRESS } from '../../internal/localized-strings.js';
	import { isActive } from '../../primitives/upload-queue.svelte.js';
	import { useFileItem, useFileUpload } from '../root/context.js';
	import type { FileUploadProgressProps } from '../types.js';

	/**
	 * FileUpload.Progress — the progress bar of one file, for the time that it uploads. Fill it with
	 * `--file-progress`. It has no value until `upload` tells the progress.
	 */
	let {
		children,
		class: className,
		element = $bindable(),
		...props
	}: FileUploadProgressProps = $props();

	const uploads = useFileUpload('Progress');
	const item = useFileItem('Progress');
	const progress = $derived(item.file.progress ?? null);
</script>

{#if isActive(item.file)}
	<div
		aria-label={uploads.source.text(FILE_UPLOAD_PROGRESS, { name: item.file.name })}
		{...props}
		bind:this={element}
		role="progressbar"
		aria-valuemin="0"
		aria-valuemax="100"
		aria-valuenow={progress === null ? undefined : Math.round(progress * 100)}
		class={className}
		data-file-upload-progress="true"
		data-indeterminate={progress === null || undefined}
	>
		{@render children?.(progress)}
	</div>
{/if}

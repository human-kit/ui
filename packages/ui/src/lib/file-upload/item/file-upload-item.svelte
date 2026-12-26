<script lang="ts">
	import { statusOf } from '../../primitives/upload-queue.svelte.js';
	import { setFileItem } from '../root/context.js';
	import type { FileUploadItemProps } from '../types.js';

	/**
	 * FileUpload.Item — one file. `--file-progress` is its progress from 0 to 1, for a bar or a ring
	 * of your own.
	 */
	let {
		file,
		children,
		style,
		class: className,
		element = $bindable(),
		...props
	}: FileUploadItemProps = $props();

	setFileItem({
		get file() {
			return file;
		}
	});
	const status = $derived(statusOf(file));
</script>

<li
	{...props}
	bind:this={element}
	class={className}
	style={`--file-progress:${status === 'done' ? 1 : (file.progress ?? 0)};${style ?? ''}`}
	data-file-upload-item={file.id}
	data-status={status}
	data-indeterminate={(status === 'uploading' && file.progress == null) || undefined}
>
	{@render children?.()}
</li>

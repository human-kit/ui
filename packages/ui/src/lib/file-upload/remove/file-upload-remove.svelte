<script lang="ts">
	import { ButtonRoot } from '../../button/index.js';
	import { FILE_UPLOAD_REMOVE } from '../../internal/localized-strings.js';
	import { useFileItem, useFileUpload } from '../root/context.js';
	import type { FileUploadActionProps } from '../types.js';

	/** FileUpload.Remove — takes the file out of the list, and stops its upload. */
	let {
		disabled = false,
		onclick,
		element = $bindable(),
		...props
	}: FileUploadActionProps = $props();

	const uploads = useFileUpload('Remove');
	const item = useFileItem('Remove');
</script>

<ButtonRoot
	aria-label={uploads.source.text(FILE_UPLOAD_REMOVE, { name: item.file.name })}
	{...props}
	bind:element
	type="button"
	disabled={disabled || uploads.source.disabled}
	data-file-upload-remove="true"
	onclick={(event: MouseEvent) => {
		onclick?.(event as never);
		if (!event.defaultPrevented) uploads.remove(item.file.id, true);
	}}
/>

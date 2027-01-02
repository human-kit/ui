<script lang="ts">
	import { ButtonRoot } from '../../button/index.js';
	import { FILE_UPLOAD_RETRY } from '../../internal/localized-strings.js';
	import { useFileItem, useFileUpload } from '../root/context.js';
	import type { FileUploadActionProps } from '../types.js';

	/** FileUpload.Retry — sends the file again. It shows after an error or a stop. */
	let {
		disabled = false,
		onclick,
		element = $bindable(),
		...props
	}: FileUploadActionProps = $props();

	const uploads = useFileUpload('Retry');
	const item = useFileItem('Retry');
</script>

{#if item.file.status === 'error' || item.file.status === 'canceled'}
	<ButtonRoot
		aria-label={uploads.source.text(FILE_UPLOAD_RETRY, { name: item.file.name })}
		{...props}
		bind:element
		type="button"
		disabled={disabled || uploads.source.disabled}
		data-file-upload-retry="true"
		onclick={(event: MouseEvent) => {
			onclick?.(event as never);
			if (!event.defaultPrevented) uploads.retry(item.file.id, true);
		}}
	/>
{/if}

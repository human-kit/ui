<script lang="ts">
	import { ButtonRoot } from '../../button/index.js';
	import { FILE_UPLOAD_CANCEL } from '../../internal/localized-strings.js';
	import { isActive } from '../../primitives/upload-queue.svelte.js';
	import { useFileItem, useFileUpload } from '../root/context.js';
	import type { FileUploadActionProps } from '../types.js';

	/** FileUpload.Cancel — stops the upload. It shows while the file uploads or waits. */
	let { onclick, element = $bindable(), ...props }: FileUploadActionProps = $props();

	const uploads = useFileUpload('Cancel');
	const item = useFileItem('Cancel');
</script>

{#if isActive(item.file)}
	<ButtonRoot
		aria-label={uploads.source.text(FILE_UPLOAD_CANCEL, { name: item.file.name })}
		{...props}
		bind:element
		type="button"
		data-file-upload-cancel="true"
		onclick={(event: MouseEvent) => {
			onclick?.(event as never);
			if (!event.defaultPrevented) uploads.cancel(item.file.id, true);
		}}
	/>
{/if}

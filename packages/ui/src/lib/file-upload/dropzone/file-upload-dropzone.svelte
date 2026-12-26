<script lang="ts">
	import { Dropzone } from '../../dropzone/index.js';
	import { filesInFolders } from '../../primitives/files.js';
	import { useFileUpload } from '../root/context.js';
	import type { FileUploadDropzoneProps } from '../types.js';

	/**
	 * FileUpload.Dropzone — the drop surface, which is also the button that opens the picker. It is a
	 * `Dropzone` with the limits of the root.
	 */
	let { disabled = false, element = $bindable(), ...props }: FileUploadDropzoneProps = $props();

	const uploads = useFileUpload('Dropzone');

	function add(files: File[], data?: DataTransfer) {
		const all = uploads.source.maxFiles > 1 ? filesInFolders(data) : undefined;
		if (all) void all.then(uploads.add);
		else uploads.add(files);
	}
</script>

<Dropzone
	{...props}
	bind:element
	accept={uploads.source.accept}
	multiple={uploads.source.maxFiles > 1}
	disabled={disabled || uploads.source.disabled}
	onFiles={add}
/>

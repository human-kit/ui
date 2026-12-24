<!-- A root that gets all of its props from one spread, with no binding. -->
<script lang="ts">
	import { FileUpload } from '../index.js';
	import type { FileUploadRootProps } from '../types.js';

	let props: Omit<FileUploadRootProps, 'children'> = $props();
</script>

<FileUpload.Root {...props}>
	<FileUpload.Trigger>Choose files</FileUpload.Trigger>
	<FileUpload.List>
		{#snippet children(file)}
			<FileUpload.Item {file}><b>{file.name}</b></FileUpload.Item>
		{/snippet}
	</FileUpload.List>
</FileUpload.Root>

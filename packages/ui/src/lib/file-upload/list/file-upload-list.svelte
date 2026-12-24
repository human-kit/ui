<script lang="ts">
	import { FILE_UPLOAD_LABEL } from '../../internal/localized-strings.js';
	import { useFileUpload } from '../root/context.js';
	import type { FileUploadListProps } from '../types.js';

	/** FileUpload.List — the files. It renders nothing while there are none. */
	let {
		children,
		class: className,
		element = $bindable(),
		...props
	}: FileUploadListProps = $props();

	const uploads = useFileUpload('List');
</script>

{#if uploads.files.length}
	<!-- Safari takes the role from a list that has no markers. -->
	<ul
		role="list"
		aria-label={props['aria-labelledby'] ? undefined : uploads.source.text(FILE_UPLOAD_LABEL)}
		{...props}
		bind:this={element}
		class={className}
		data-file-upload-list="true"
	>
		{#each uploads.files as file (file.id)}{@render children(file)}{/each}
	</ul>
{/if}

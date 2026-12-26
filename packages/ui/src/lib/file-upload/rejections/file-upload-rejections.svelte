<script lang="ts">
	import { useFileUpload } from '../root/context.js';
	import type { FileUploadRejectionsProps } from '../types.js';

	/**
	 * FileUpload.Rejections — the files that the component did not take the last time, with the reason
	 * for each one. The root also announces them.
	 */
	let {
		children,
		class: className,
		itemClass,
		element = $bindable(),
		...props
	}: FileUploadRejectionsProps = $props();

	const uploads = useFileUpload('Rejections');
</script>

{#if uploads.rejections.length}
	<ul
		role="list"
		{...props}
		bind:this={element}
		class={className}
		data-file-upload-rejections="true"
	>
		{#each uploads.rejections as rejection (rejection.id)}
			<li class={itemClass} data-reason={rejection.reason}>
				{#if children}{@render children(rejection)}{:else}{rejection.message}{/if}
			</li>
		{/each}
	</ul>
{/if}

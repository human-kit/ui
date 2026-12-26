<script lang="ts">
	import { useFileItem } from '../root/context.js';
	import type { FileUploadPreviewProps } from '../types.js';

	/**
	 * FileUpload.Preview — the picture of an image file. The children show for all of the other files,
	 * and for an image that the browser cannot draw.
	 */
	let {
		children,
		class: className,
		alt = '',
		element = $bindable(),
		onerror,
		...props
	}: FileUploadPreviewProps = $props();

	const item = useFileItem('Preview');
	const isImage = $derived(
		item.file.type
			? item.file.type.startsWith('image/')
			: /\.(avif|gif|jpe?g|png|svg|webp)$/i.test(item.file.name)
	);

	const source = $derived(isImage ? item.file.file : undefined);
	let local = $state<string>();
	let failed = $state<string>();
	const src = $derived(source ? local : isImage ? item.file.url : undefined);

	// The address holds the file in the memory of the page until someone gives it back.
	$effect(() => {
		if (!source) return;
		const url = URL.createObjectURL(source);
		local = url;
		return () => {
			URL.revokeObjectURL(url);
			local = undefined;
		};
	});
</script>

{#if src && failed !== src}
	<img
		decoding="async"
		{...props}
		bind:this={element}
		{alt}
		{src}
		class={className}
		data-file-upload-preview="true"
		onerror={(event) => {
			failed = src;
			onerror?.(event);
		}}
	/>
{:else if !source || failed}
	{@render children?.(item.file)}
{/if}

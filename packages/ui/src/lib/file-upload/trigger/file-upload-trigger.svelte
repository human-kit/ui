<script lang="ts">
	import { ButtonRoot } from '../../button/index.js';
	import { useFileUpload } from '../root/context.js';
	import type { FileUploadTriggerProps } from '../types.js';

	/**
	 * FileUpload.Trigger — a button that opens the picker of files, of folders or the camera. Use it
	 * with no drop zone, or next to one.
	 */
	let {
		directory = false,
		capture,
		disabled = false,
		element = $bindable(),
		onclick,
		...props
	}: FileUploadTriggerProps = $props();

	const uploads = useFileUpload('Trigger');
	const off = $derived(disabled || uploads.source.disabled);
	let input = $state.raw<HTMLInputElement | null>(null);
</script>

<ButtonRoot
	{...props}
	bind:element
	type="button"
	disabled={off}
	data-file-upload-trigger="true"
	onclick={(event: MouseEvent) => {
		onclick?.(event as never);
		if (!event.defaultPrevented) input?.click();
	}}
/>
<input
	bind:this={input}
	type="file"
	accept={uploads.source.accept}
	multiple={uploads.source.maxFiles > 1 && !capture}
	webkitdirectory={directory || undefined}
	{capture}
	disabled={off}
	hidden
	tabindex="-1"
	aria-hidden="true"
	onchange={(event) => {
		uploads.add(Array.from(event.currentTarget.files ?? []));
		// The same file again must also send a change.
		event.currentTarget.value = '';
	}}
/>

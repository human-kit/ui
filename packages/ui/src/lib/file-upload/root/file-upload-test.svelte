<script lang="ts">
	import { LocaleProvider } from '../../locale-provider/index.js';
	import { FileUpload } from '../index.js';
	import type { FileUploadContext, FileUploadRootProps } from '../types.js';

	let {
		locale = 'en',
		dropzone = true,
		previews = false,
		current = $bindable(),
		files = $bindable(),
		...props
	}: Omit<FileUploadRootProps, 'children'> & {
		locale?: string;
		dropzone?: boolean;
		previews?: boolean;
		current?: FileUploadContext;
	} = $props();
</script>

{#snippet parts(state: FileUploadContext)}
	{((current = state), '')}
	{#if dropzone}<FileUpload.Dropzone>Drop files here</FileUpload.Dropzone>{/if}
	<FileUpload.Trigger>Choose files</FileUpload.Trigger>
	<FileUpload.List>
		{#snippet children(file)}
			<FileUpload.Item {file}>
				{#if previews}<FileUpload.Preview>no picture</FileUpload.Preview>{/if}
				<b>{file.name}</b>
				<FileUpload.ItemStatus />
				<FileUpload.Progress />
				<FileUpload.Cancel>Cancel</FileUpload.Cancel>
				<FileUpload.Retry>Retry</FileUpload.Retry>
				<FileUpload.Remove>Remove</FileUpload.Remove>
			</FileUpload.Item>
		{/snippet}
	</FileUpload.List>
	<FileUpload.Rejections />
{/snippet}

<LocaleProvider {locale}>
	<form onsubmit={(event) => event.preventDefault()}>
		<input name="title" aria-label="Title" />
		<FileUpload.Root {...props} bind:files>
			{#snippet children(state)}{@render parts(state)}{/snippet}
		</FileUpload.Root>
	</form>
</LocaleProvider>

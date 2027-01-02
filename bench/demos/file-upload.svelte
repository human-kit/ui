<script>
	import { FileUpload } from '@human-kit/ui/file-upload';

	let { tick = 0 } = $props();
	const files = [
		{ id: '1', name: 'contract.pdf', size: 240_000, url: '/contract.pdf' },
		{ id: '2', name: 'invoice.pdf', size: 90_000, url: '/invoice.pdf' }
	];
</script>

<FileUpload.Root name="documents" defaultFiles={files} disabled={tick % 2 === 1}>
	<FileUpload.List>
		{#snippet children(file)}
			<FileUpload.Item {file}>
				<span>{file.name} {tick}</span>
				<FileUpload.ItemStatus />
				<FileUpload.Remove>Remove</FileUpload.Remove>
			</FileUpload.Item>
		{/snippet}
	</FileUpload.List>
	<FileUpload.Trigger>Add documents</FileUpload.Trigger>
</FileUpload.Root>

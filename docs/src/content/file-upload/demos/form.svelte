<script lang="ts">
	import { FileUpload } from '@human-kit/ui';

	let sent = $state('');

	const buttonClass =
		'inline-flex h-10 items-center justify-center border border-neutral-300 px-4 text-sm text-neutral-900 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:border-neutral-700 dark:text-white dark:focus-visible:outline-white';
</script>

<form
	class="flex w-full max-w-100 flex-col gap-3 text-sm text-neutral-900 dark:text-white"
	onsubmit={(event) => {
		event.preventDefault();
		const values = new FormData(event.currentTarget).getAll('documents');
		sent = values.map((value) => (typeof value === 'string' ? value : value.name)).join(', ');
	}}
>
	<FileUpload.Root
		name="documents"
		defaultFiles={[{ id: '1', name: 'contract.pdf', size: 240_000, url: '/files/contract.pdf' }]}
		class="flex flex-col gap-3"
	>
		<FileUpload.List class="m-0 flex list-none flex-col gap-2 p-0">
			{#snippet children(file)}
				<FileUpload.Item
					{file}
					class="m-0 flex min-h-12 items-center gap-3 border border-neutral-200 ps-3 dark:border-neutral-800"
				>
					<span class="min-w-0 flex-1 truncate">{file.name}</span>
					<FileUpload.ItemStatus class="text-xs text-neutral-600 dark:text-neutral-400" />
					<FileUpload.Remove class="h-12 px-3 underline outline-none focus-visible:outline-2">
						Remove
					</FileUpload.Remove>
				</FileUpload.Item>
			{/snippet}
		</FileUpload.List>
		<FileUpload.Trigger class={buttonClass}>Add documents</FileUpload.Trigger>
	</FileUpload.Root>
	<div class="flex gap-2">
		<button type="submit" class={buttonClass}>Send</button>
		<button type="reset" class={buttonClass}>Reset</button>
	</div>
	<!-- Not an <output>: a form reset replaces the text in it, and Svelte then updates the old text. -->
	<p role="status" class="m-0">{sent && `Sent: ${sent}`}</p>
</form>

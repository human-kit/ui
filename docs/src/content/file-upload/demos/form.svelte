<script lang="ts">
	import { FileUpload } from '@human-kit/ui';

	let sent = $state('');

	const baseClass =
		'inline-flex h-8 items-center justify-center border px-4 text-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 pointer-coarse:h-10 dark:focus-visible:outline-white';
	const buttonClass = `${baseClass} border-neutral-300 text-neutral-900 dark:border-neutral-700 dark:text-white`;
	const sendClass = `${baseClass} border-neutral-900 bg-neutral-900 text-white dark:border-white dark:bg-white dark:text-neutral-900`;
</script>

{#snippet fileName(name: string)}
	<!-- A long name is cut in the middle: the end and the extension stay. -->
	<span class="inline-flex max-w-full align-bottom whitespace-pre" dir="auto" title={name}>
		<span class="overflow-hidden text-ellipsis">{name.slice(0, -8)}</span><span class="shrink-0"
			>{name.slice(-8)}</span
		>
	</span>
{/snippet}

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
					<span class="min-w-0 flex-1">{@render fileName(file.name)}</span>
					<FileUpload.ItemStatus class="text-xs text-neutral-600 dark:text-neutral-400" />
					<FileUpload.Remove
						class="h-8 px-3 underline pointer-coarse:h-10 outline-none focus-visible:outline-2"
					>
						Remove
					</FileUpload.Remove>
				</FileUpload.Item>
			{/snippet}
		</FileUpload.List>
		<FileUpload.Trigger class={buttonClass}>Add documents</FileUpload.Trigger>
	</FileUpload.Root>
	<div class="flex gap-2">
		<button type="submit" class={sendClass}>Send</button>
		<button type="reset" class={buttonClass}>Reset</button>
	</div>
	<!-- Not an <output>: a form reset replaces the text in it, and Svelte then updates the old text. -->
	<p role="status" class="m-0">{sent && `Sent: ${sent}`}</p>
</form>

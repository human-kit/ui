<script lang="ts">
	import { Button, useToastManager } from '@human-kit/ui';

	// From the provider around the app.
	const toasts = useToastManager();
	let deleted = $state(false);

	const buttonClass =
		'border border-neutral-300 px-3 py-1 text-sm text-neutral-900 outline-none transition-colors duration-100 hover:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 disabled:opacity-50 dark:border-neutral-700 dark:text-white dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:focus-visible:outline-white';
</script>

<Button.Root
	class={buttonClass}
	disabled={deleted}
	onclick={() => {
		deleted = true;
		toasts.add({
			title: 'Message deleted',
			timeout: 8000,
			data: { action: { label: 'Undo', onclick: () => (deleted = false) } }
		});
	}}
>
	{deleted ? 'Deleted' : 'Delete the message'}
</Button.Root>

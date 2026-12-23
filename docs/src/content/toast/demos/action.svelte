<script lang="ts">
	import { useToastManager } from '@human-kit/ui';

	// From the provider around the app.
	const toasts = useToastManager();
	let deleted = $state(false);

	const buttonClass =
		'border border-neutral-300 px-3 py-1 text-sm text-neutral-900 outline-none hover:bg-neutral-100 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 disabled:opacity-50 dark:border-neutral-700 dark:text-white dark:hover:bg-neutral-800 dark:focus-visible:outline-white';
</script>

<button
	type="button"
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
</button>

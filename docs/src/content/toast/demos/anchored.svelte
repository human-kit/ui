<script lang="ts">
	import { Button, useToastManager } from '@human-kit/ui';

	// From the provider around the app.
	const toasts = useToastManager();
	let copyButton = $state<HTMLButtonElement | null>(null);

	const buttonClass =
		'border border-neutral-300 px-3 py-1 text-sm text-neutral-900 outline-none transition-colors duration-100 hover:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:border-neutral-700 dark:text-white dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:focus-visible:outline-white';
</script>

<!-- The same id keeps one toast on a second press: `add` updates it, and the timer starts
     again. -->
<Button.Root
	bind:element={copyButton}
	class={buttonClass}
	onclick={() =>
		toasts.add({
			id: 'copied',
			title: 'Link copied',
			anchor: copyButton,
			placement: 'top',
			timeout: 2000
		})}
>
	Copy link
</Button.Root>

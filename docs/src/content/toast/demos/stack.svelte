<script lang="ts">
	import { Button, useToastManager } from '@human-kit/ui';

	const toasts = useToastManager();

	function addThree() {
		for (const name of ['photo.png', 'notes.txt', 'plan.pdf']) {
			toasts.add({ title: `${name} saved`, description: 'The copy is on the server.' });
		}
	}
</script>

<Button.Root
	onclick={addThree}
	class="border border-neutral-300 px-3 py-1 text-sm text-neutral-900 outline-none transition-colors duration-100 hover:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:border-neutral-700 dark:text-white dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:focus-visible:outline-white"
>
	Add three toasts
</Button.Root>

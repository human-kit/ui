<script lang="ts">
	import { useToastManager } from '@human-kit/ui';

	const toasts = useToastManager();

	function addThree() {
		for (const name of ['photo.png', 'notes.txt', 'plan.pdf']) {
			toasts.add({ title: `${name} saved`, description: 'The copy is on the server.' });
		}
	}
</script>

<button
	type="button"
	onclick={addThree}
	class="border border-neutral-300 px-3 py-1 text-sm text-neutral-900 outline-none hover:bg-neutral-100 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:border-neutral-700 dark:text-white dark:hover:bg-neutral-800 dark:focus-visible:outline-white"
>
	Add three toasts
</button>

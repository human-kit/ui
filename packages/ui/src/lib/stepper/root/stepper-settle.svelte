<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { useStepperContext } from './context.svelte.js';

	/**
	 * Comes after the parts of the stepper. On the server, a part renders before the steps after it
	 * register. Svelte renders a component again when a binding of it gets a value, thus this value
	 * gives the server a second render, which knows all of the steps. It does nothing in the browser.
	 */
	let { isSettled = $bindable() }: { isSettled: true | undefined } = $props();

	const ctx = useStepperContext('Stepper.Root');
	if (!browser) {
		ctx.settle();
		isSettled = true;
	}
</script>

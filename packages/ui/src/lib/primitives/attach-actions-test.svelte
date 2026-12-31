<script lang="ts">
	import { attachActions } from './attach-actions.svelte.js';

	type Props = {
		values: { shown: boolean; first: number; second: number };
		log: (entry: string) => void;
	};
	let { values, log }: Props = $props();

	// It reads `values.second` in its setup, as an action that calls the application can do.
	const action = (name: string) => (_node: HTMLElement, value: number) => {
		log(`${name} setup ${value} ${values.second}`);
		return {
			update: (next: number) => log(`${name} update ${next}`),
			destroy: () => log(`${name} destroy`)
		};
	};
	const once = () => log('c setup');
</script>

{#if values.shown}
	<div
		{@attach attachActions((use) => {
			use(action('a'), () => values.first);
			use(action('b'), () => values.second);
			use(once);
		})}
	></div>
{/if}

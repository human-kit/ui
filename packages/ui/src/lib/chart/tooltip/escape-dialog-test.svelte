<!-- A chart in a dialog, or a chart that opens a dialog when the user selects a point. -->
<script lang="ts">
	import { Dialog } from '../../dialog/index.js';
	import EscapeTest from './escape-test.svelte';

	let { inside }: { inside: boolean } = $props();
	// svelte-ignore state_referenced_locally
	let open = $state(inside);
</script>

<input aria-label="Out of the chart" />
{#if !inside}<EscapeTest onSelect={() => (open = true)} />{/if}
<Dialog.Root bind:open>
	<Dialog.Portal>
		<Dialog.Content>
			<Dialog.Title>Dialog</Dialog.Title>
			<button type="button">Button</button>
			{#if inside}<EscapeTest />{/if}
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>

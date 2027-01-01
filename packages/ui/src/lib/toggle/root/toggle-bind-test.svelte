<script lang="ts">
	import { Toggle } from '../index.js';

	let element = $state<HTMLButtonElement | null>(null);
	let external = $state(false);
	let shown = $state(true);
</script>

{#if shown}
	<!-- `selected` without a binding: the toggle holds a click until the parent passes a new value. -->
	<Toggle.Root bind:element selected={external} aria-label="Bold">B</Toggle.Root>
{/if}

<output data-testid="bound">
	{element ? element.getAttribute('aria-label') : String(element)}
</output>
<button type="button" data-select onclick={() => (external = true)}>Select</button>
<button type="button" data-unselect onclick={() => (external = false)}>Unselect</button>
<button type="button" data-hide onclick={() => (shown = false)}>Hide</button>

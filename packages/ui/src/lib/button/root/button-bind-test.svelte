<script lang="ts">
	import { Button } from '../index.js';

	let element = $state<HTMLButtonElement | null>();
	let shown = $state(true);
</script>

{#if shown}
	<Button.Root bind:element aria-label="Bound">Bound</Button.Root>
{/if}

<output data-testid="bound">
	{element ? element.getAttribute('aria-label') : String(element)}
</output>
<button type="button" data-hide onclick={() => (shown = false)}>Hide</button>

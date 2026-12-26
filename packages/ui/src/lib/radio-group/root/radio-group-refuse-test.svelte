<script lang="ts">
	import { tick } from 'svelte';
	import { RadioGroup } from '../index.js';

	let value = $state('small');

	// A value that comes back before the group renders is no change for it.
	async function refuse() {
		await tick();
		value = 'small';
	}
</script>

<RadioGroup.Root bind:value onChange={refuse} aria-label="Size">
	{#each ['small', 'large'] as size (size)}
		<RadioGroup.Item
			value={size}
			aria-label={size}
			data-testid={`radio-${size}`}
			style="width:20px;height:20px;display:inline-block"
		/>
	{/each}
</RadioGroup.Root>

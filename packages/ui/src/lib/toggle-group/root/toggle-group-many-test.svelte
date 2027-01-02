<script lang="ts">
	import { ToggleGroup } from '../index.js';

	let { count, disabledItem }: { count: number; disabledItem?: string } = $props();
</script>

<ToggleGroup.Root aria-label="Many">
	{#each { length: count }, index (index)}
		<ToggleGroup.Item
			value="v{index}"
			aria-label="v{index}"
			disabled={disabledItem === `v${index}`}
			data-testid="v{index}"
		/>
	{/each}
</ToggleGroup.Root>

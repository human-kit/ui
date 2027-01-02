<script lang="ts">
	import { RadioGroup } from '../index.js';

	let { count, disabledItem }: { count: number; disabledItem?: string } = $props();
</script>

<RadioGroup.Root aria-label="Many">
	{#each { length: count }, index (index)}
		<RadioGroup.Item
			value="v{index}"
			aria-label="v{index}"
			disabled={disabledItem === `v${index}`}
			data-testid="v{index}"
		/>
	{/each}
</RadioGroup.Root>

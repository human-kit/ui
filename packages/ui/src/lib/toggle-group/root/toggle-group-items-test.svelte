<script lang="ts">
	import { ToggleGroup, type ToggleGroupRootProps } from '../index.js';

	let {
		items,
		value = $bindable(),
		...rest
	}: Omit<ToggleGroupRootProps, 'children'> & { items: string[] } = $props();
</script>

<ToggleGroup.Root bind:value aria-label="Items" {...rest}>
	{#each items as item (item)}
		<ToggleGroup.Item value={item} data-testid={item}>{item}</ToggleGroup.Item>
	{/each}
</ToggleGroup.Root>

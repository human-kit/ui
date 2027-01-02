<script lang="ts">
	import { CheckboxGroup, type CheckboxGroupRootProps } from '../index.js';

	let {
		items,
		value = $bindable(),
		...rest
	}: Omit<CheckboxGroupRootProps, 'children'> & { items: string[] } = $props();
</script>

<CheckboxGroup.Root bind:value aria-label="Items" {...rest}>
	{#each items as item (item)}
		<CheckboxGroup.Item value={item} data-testid={item}>{item}</CheckboxGroup.Item>
	{/each}
</CheckboxGroup.Root>

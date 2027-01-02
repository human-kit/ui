<script lang="ts">
	import { RadioGroup, type RadioGroupRootProps } from '../index.js';

	let {
		items,
		value = $bindable(),
		...rest
	}: Omit<RadioGroupRootProps, 'children'> & { items: string[] } = $props();
</script>

<RadioGroup.Root bind:value aria-label="Items" {...rest}>
	{#each items as item (item)}
		<RadioGroup.Item id="item-{item}" value={item} data-testid={item}>{item}</RadioGroup.Item>
	{/each}
</RadioGroup.Root>

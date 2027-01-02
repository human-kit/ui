<script>
	import { Select } from '@human-kit/ui/select';
	import { fruits } from './data.js';

	let { tick = 0 } = $props();
</script>

<Select.Root items={fruits} name="fruit" isDisabled={tick % 2 === 1}>
	<Select.Label>Fruit {tick}</Select.Label>
	<Select.Trigger>
		<Select.Value />
	</Select.Trigger>
	<Select.Popover>
		<Select.List>
			{#each fruits as fruit (fruit.id)}
				<Select.Item id={fruit.id}>{fruit.label}</Select.Item>
			{/each}
		</Select.List>
	</Select.Popover>
</Select.Root>

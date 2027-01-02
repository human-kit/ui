<script>
	import { ComboBox } from '@human-kit/ui/combobox';
	import { fruits } from './data.js';

	let { tick = 0 } = $props();
</script>

<ComboBox.Root isDisabled={tick % 2 === 1}>
	<ComboBox.Input aria-label="Fruit {tick}" />
	<ComboBox.Trigger aria-label="Show fruits" />
	<ComboBox.Popover>
		<ComboBox.List>
			{#each fruits as fruit (fruit.id)}
				<ComboBox.Item id={fruit.id}>{fruit.label}</ComboBox.Item>
			{/each}
		</ComboBox.List>
	</ComboBox.Popover>
</ComboBox.Root>

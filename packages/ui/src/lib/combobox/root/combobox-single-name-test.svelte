<script lang="ts">
	import ComboBox from '../index.js';

	type Fruit = { id: string; name: string };

	type Props = {
		/** What the root gets in `items`. */
		items?: Fruit[];
		options: Fruit[];
		value?: string | null;
	};

	let { items, options, value }: Props = $props();
</script>

<ComboBox.Root {items} {value}>
	<ComboBox.Input aria-label="Fruit" />
	<ComboBox.Popover>
		<ComboBox.List>
			{#each options as option (option.id)}
				<ComboBox.Item id={option.id} textValue={option.name}>{option.name}</ComboBox.Item>
			{/each}
		</ComboBox.List>
	</ComboBox.Popover>
</ComboBox.Root>

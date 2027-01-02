<script lang="ts">
	import ComboBox from '../index.js';

	/** The text of an option can be longer than the name in `items`. */
	type Fruit = { id: string; name: string; text?: string; disabled?: boolean };

	type Props = {
		/** What the root gets in `items`. */
		items?: Fruit[];
		/** The options of the list. The default is `items`. */
		options?: Fruit[];
		value?: (string | number)[];
		controlledValue?: boolean;
		filter?: null;
		onInputChange?: (text: string) => void;
	};

	let {
		items,
		options,
		value = [],
		controlledValue = false,
		filter,
		onInputChange
	}: Props = $props();
</script>

<ComboBox.Root
	id="fruit"
	{items}
	{value}
	{controlledValue}
	{filter}
	{onInputChange}
	selectionMode="multiple"
>
	<ComboBox.Tags>
		{#snippet children({ item })}
			<ComboBox.Tag>{item.label}<ComboBox.TagRemove /></ComboBox.Tag>
		{/snippet}
	</ComboBox.Tags>
	<ComboBox.Input aria-label="Fruits" />
	<ComboBox.Popover>
		<ComboBox.List>
			{#each options ?? items ?? [] as option (option.id)}
				<ComboBox.Item
					id={option.id}
					textValue={option.text ?? option.name}
					disabled={option.disabled}
				>
					{option.text ?? option.name}
				</ComboBox.Item>
			{/each}
		</ComboBox.List>
	</ComboBox.Popover>
</ComboBox.Root>

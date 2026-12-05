<script lang="ts">
	import ListBox from '../listbox/index.js';
	import ComboBox from '../combobox/index.js';
	import { Select } from '../select/index.js';

	type Props = {
		overrides?: boolean;
		onItemClick?: (event: MouseEvent) => void;
	};

	let { overrides = true, onItemClick }: Props = $props();

	const triggerProps: Record<string, unknown> = {
		id: 'custom-trigger',
		role: 'button',
		'aria-haspopup': 'menu',
		'data-state': 'custom'
	};

	const fruits = [
		{ id: 'apple', name: 'Apple' },
		{ id: 'banana', name: 'Banana' }
	];
</script>

<!-- A prop that is left out, not one set to `undefined`: that one removes the attribute. -->
<ListBox.Root aria-label="Fruits" {...overrides ? { tabindex: 3 } : {}} data-testid="list">
	{#each fruits as fruit (fruit.id)}
		<ListBox.Item
			id={fruit.id}
			textValue={fruit.name}
			{...overrides && fruit.id === 'apple' ? { tabindex: -1, role: 'menuitemradio' } : {}}
			{...fruit.id === 'apple' ? { 'aria-describedby': 'hint', onclick: onItemClick } : {}}
		>
			{fruit.name}
		</ListBox.Item>
	{/each}
</ListBox.Root>

<Select.Root aria-label="Fruit">
	<!-- Names that the type of the trigger leaves out, passed anyway. -->
	<Select.Trigger {...triggerProps} title="Pick a fruit" data-testid="select-trigger">
		<Select.Value />
	</Select.Trigger>
	<Select.Popover>
		<Select.List>
			{#each fruits as fruit (fruit.id)}
				<Select.Item id={fruit.id}>{fruit.name}</Select.Item>
			{/each}
		</Select.List>
	</Select.Popover>
</Select.Root>

<ComboBox.Root aria-label="Country">
	<ComboBox.Input
		data-testid="combobox-input"
		{...overrides ? { autocomplete: 'off', 'aria-haspopup': 'dialog', tabindex: 2 } : {}}
		aria-describedby="hint"
		data-input-root="replaced"
	/>
	<ComboBox.Popover>
		<ComboBox.List>
			{#each fruits as fruit (fruit.id)}
				<ComboBox.Item id={fruit.id} textValue={fruit.name}>{fruit.name}</ComboBox.Item>
			{/each}
		</ComboBox.List>
	</ComboBox.Popover>
</ComboBox.Root>

<p id="hint">Hint</p>

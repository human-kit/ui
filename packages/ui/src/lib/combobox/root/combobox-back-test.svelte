<!-- A combobox that reports each change, with the state in the component or in this owner. -->
<script lang="ts">
	import { untrack } from 'svelte';
	import ComboBox from '../index.js';

	type Value = string | number | null | (string | number)[];
	type Props = {
		selectionMode?: 'single' | 'multiple';
		/** The owner holds the value, the text and the open state, and sends each change down. */
		controlled?: boolean;
		selected?: boolean;
		shouldCloseOnBlur?: boolean;
		onCall?: (call: string) => void;
	};

	let {
		selectionMode = 'single',
		controlled = false,
		selected = true,
		shouldCloseOnBlur = true,
		onCall
	}: Props = $props();

	const items = [
		{ id: 'co', name: 'Colombia' },
		{ id: 'pe', name: 'Peru' }
	];
	const start: Value = untrack(() =>
		selectionMode === 'multiple' ? (selected ? ['co'] : []) : selected ? 'co' : null
	);

	let value = $state<Value>(start);
	let inputValue = $state(
		untrack(() => (selectionMode === 'single' && selected ? 'Colombia' : ''))
	);
	let open = $state(false);

	const owned = $derived(
		controlled
			? {
					value,
					inputValue,
					open,
					controlledValue: true,
					controlledInputValue: true,
					controlledOpen: true
				}
			: { defaultValue: start }
	);
</script>

<ComboBox.Root
	{...owned}
	{items}
	{selectionMode}
	aria-label="Country"
	onChange={(next) => {
		value = next;
		onCall?.(`value ${JSON.stringify(next)}`);
	}}
	onInputChange={(next) => {
		inputValue = next;
		onCall?.(`text ${next}`);
	}}
	onOpenChange={(next) => {
		open = next;
		onCall?.(`open ${next}`);
	}}
>
	<ComboBox.Input aria-label="Country" />
	<ComboBox.Popover {shouldCloseOnBlur}>
		<p>Countries of the Andes</p>
		<ComboBox.List>
			{#each items as item (item.id)}
				<ComboBox.Item id={item.id} textValue={item.name}>{item.name}</ComboBox.Item>
			{/each}
		</ComboBox.List>
	</ComboBox.Popover>
</ComboBox.Root>

<script lang="ts">
	import Autocomplete from '../index.js';

	type AutocompleteFilter = (textValue: string, inputValue: string) => boolean;

	type Props = {
		id?: string;
		disabled?: boolean;
		readonly?: boolean;
		filter?: AutocompleteFilter | null;
		autoHighlight?: boolean;
		selectionMode?: 'single' | 'multiple';
		disabledKeys?: string[];
		defaultValue?: string[];
		onValueChange?: (value: (string | number)[]) => void;
		/** Marks the items with `disabled`: without it only `disabledKeys` of the list knows. */
		markDisabledItems?: boolean;
		/** One more fruit, with this name. */
		extra?: string;
	};

	let {
		id,
		disabled = false,
		readonly = false,
		filter,
		autoHighlight = true,
		selectionMode = 'single',
		disabledKeys = [],
		defaultValue,
		onValueChange,
		markDisabledItems = true,
		extra
	}: Props = $props();

	let selectedValue = $state<(string | number)[]>([]);

	const fruits = [
		{ id: 'apple', name: 'Apple' },
		{ id: 'banana', name: 'Banana' },
		{ id: 'cherry', name: 'Cherry' },
		{ id: 'grape', name: 'Grape' },
		{ id: 'lemon', name: 'Lemon' },
		{ id: 'mango', name: 'Mango' },
		{ id: 'orange', name: 'Orange' },
		{ id: 'peach', name: 'Peach' }
	];
	const shown = $derived(extra ? [...fruits, { id: 'extra', name: extra }] : fruits);

	function handleChange(value: Set<string | number>) {
		selectedValue = Array.from(value);
		onValueChange?.(selectedValue);
	}
</script>

<Autocomplete.Root {id} {disabled} {readonly} {filter} {autoHighlight} aria-label="Fruits">
	<Autocomplete.Input placeholder="Search fruits..." aria-label="Search fruits" />
	<Autocomplete.Status />
	<Autocomplete.List {selectionMode} {defaultValue} {disabledKeys} onChange={handleChange}>
		{#each shown as fruit (fruit.id)}
			<Autocomplete.Item
				id={fruit.id}
				textValue={fruit.name}
				disabled={markDisabledItems ? disabledKeys.includes(fruit.id) : undefined}
				class="fruit-option"
				data-fruit={fruit.id}
			>
				<!-- Nested content to exercise clicks landing on child elements -->
				<span data-testid={`label-${fruit.id}`}>{fruit.name}</span>
				<Autocomplete.ItemIndicator />
			</Autocomplete.Item>
		{/each}
		<Autocomplete.Empty>No fruits found</Autocomplete.Empty>
	</Autocomplete.List>
</Autocomplete.Root>

<output data-selected-value>{selectedValue.join(',')}</output>

<!-- Button outside the autocomplete for testing blur behavior -->
<button type="button" data-testid="outside-button">Outside</button>

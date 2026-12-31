<script lang="ts">
	import { untrack } from 'svelte';
	import ComboBox from '../index.js';
	import LocaleProvider from '../../locale-provider/locale-provider.svelte';

	type Value = string | number | null | (string | number)[];

	interface Props {
		/** `revert`: the parent writes back the value before a removal. `controlled`: it keeps it. */
		refuses?: 'revert' | 'controlled';
		/** The list of the parent has only the items that are not selected. */
		hideSelected?: boolean;
		locale?: string;
	}

	let { refuses, hideSelected = false, locale = 'en-US' }: Props = $props();

	const all = [
		{ id: 'apple', name: 'Apple' },
		{ id: 'banana', name: 'Banana' },
		{ id: 'cherry', name: 'Cherry' }
	];

	const preset = untrack(() => refuses) === 'controlled' ? ['apple', 'banana'] : [];
	let value = $state<(string | number)[]>(preset);
	const items = $derived(hideSelected ? all.filter((item) => !value.includes(item.id)) : all);
	let previous: (string | number)[] = [];

	function handleChange(next: Value) {
		if (!Array.isArray(next)) return;
		if (refuses === 'revert' && next.length < previous.length) value = [...previous];
		previous = refuses === 'controlled' ? previous : [...value];
	}
</script>

<LocaleProvider {locale}>
	<ComboBox.Root
		bind:value={() => value, (next) => (value = next as (string | number)[])}
		controlledValue={refuses === 'controlled'}
		selectionMode="multiple"
		closeOnSelect={false}
		onChange={handleChange}
	>
		<ComboBox.Tags>
			{#snippet children({ item })}
				<ComboBox.Tag>
					<span>{item.label}</span>
					<ComboBox.TagRemove />
				</ComboBox.Tag>
			{/snippet}
		</ComboBox.Tags>
		<ComboBox.Input aria-label="Fruits" />
		<ComboBox.Trigger>▼</ComboBox.Trigger>
		<ComboBox.Status />
		<ComboBox.Popover>
			<ComboBox.List>
				{#each items as item (item.id)}
					<ComboBox.Item id={item.id} textValue={item.name}>{item.name}</ComboBox.Item>
				{/each}
			</ComboBox.List>
		</ComboBox.Popover>
	</ComboBox.Root>
</LocaleProvider>

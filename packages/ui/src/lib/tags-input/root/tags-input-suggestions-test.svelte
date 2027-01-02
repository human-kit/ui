<script lang="ts">
	import { Autocomplete } from '../../autocomplete/index.js';
	import { ComboBox } from '../../combobox/index.js';
	import { TagsInput } from '../index.js';

	let {
		kind = 'combobox',
		addOnBlur = false,
		required = false,
		disabled = false
	}: {
		kind?: 'combobox' | 'autocomplete';
		addOnBlur?: boolean;
		required?: boolean;
		disabled?: boolean;
	} = $props();

	const fruits = ['apple', 'banana', 'cherry', 'mango'];
	let value = $state(['kiwi']);
	const suggestions = $derived(fruits.filter((fruit) => !value.includes(fruit)));
</script>

<TagsInput.Root bind:value {addOnBlur} {required} {disabled}>
	{#snippet children({ add })}
		<TagsInput.Label>Fruits</TagsInput.Label>
		<TagsInput.Control>
			<TagsInput.Tags>
				{#snippet children({ item })}
					<TagsInput.Tag data-testid="tag-{item.value}">
						{item.label}
						<TagsInput.TagRemove />
					</TagsInput.Tag>
				{/snippet}
			</TagsInput.Tags>
			{#if kind === 'combobox'}
				<ComboBox.Root onChange={add} aria-label="Suggestions">
					<TagsInput.Input>
						{#snippet children({ props })}
							<ComboBox.Input {...props} />
						{/snippet}
					</TagsInput.Input>
					<ComboBox.Popover>
						<ComboBox.List>
							{#each suggestions as fruit (fruit)}
								<ComboBox.Item id={fruit} textValue={fruit}>{fruit}</ComboBox.Item>
							{/each}
						</ComboBox.List>
					</ComboBox.Popover>
				</ComboBox.Root>
			{:else}
				<Autocomplete.Root aria-label="Suggestions">
					<TagsInput.Input>
						{#snippet children({ props })}
							<Autocomplete.Input {...props} />
						{/snippet}
					</TagsInput.Input>
					<Autocomplete.List selectionMode="single" onChange={add}>
						{#each suggestions as fruit (fruit)}
							<Autocomplete.Item id={fruit}>{fruit}</Autocomplete.Item>
						{/each}
					</Autocomplete.List>
				</Autocomplete.Root>
			{/if}
		</TagsInput.Control>
	{/snippet}
</TagsInput.Root>
<output data-testid="value">{JSON.stringify(value)}</output>
<button type="button">After</button>

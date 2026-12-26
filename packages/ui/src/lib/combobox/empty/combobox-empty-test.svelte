<script lang="ts">
	import ComboBox from '../index.js';

	type Props = {
		/** Where the part is: after the items, or in the snippet of a virtualized list. */
		mode?: 'children' | 'snippet' | 'none';
		/** The `emptyPlaceholder` of the list, next to the part. */
		placeholder?: string;
		text?: string;
	};

	let { mode = 'children', placeholder, text = 'No fruits found' }: Props = $props();

	const fruits = [
		{ id: 'apple', name: 'Apple' },
		{ id: 'banana', name: 'Banana' }
	];
</script>

{#snippet empty()}
	<ComboBox.Empty class="my-empty" data-testid="empty">{text}</ComboBox.Empty>
{/snippet}

<ComboBox.Root items={fruits}>
	<ComboBox.Input aria-label="Fruit" />
	<ComboBox.Popover>
		{#if mode === 'snippet'}
			<ComboBox.List virtualizer={{ rowHeight: 24 }} emptyPlaceholder={empty}>
				{#snippet children(fruit: { id: string; name: string })}
					<ComboBox.Item id={fruit.id} textValue={fruit.name} style="height: 24px">
						{fruit.name}
					</ComboBox.Item>
				{/snippet}
			</ComboBox.List>
		{:else}
			<ComboBox.List emptyPlaceholder={placeholder}>
				{#each fruits as fruit (fruit.id)}
					<ComboBox.Item id={fruit.id} textValue={fruit.name}>{fruit.name}</ComboBox.Item>
				{/each}
				{#if mode === 'children'}
					{@render empty()}
				{/if}
			</ComboBox.List>
		{/if}
	</ComboBox.Popover>
</ComboBox.Root>

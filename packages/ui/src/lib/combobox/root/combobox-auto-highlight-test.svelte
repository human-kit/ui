<script lang="ts">
	import ComboBox from '../index.js';

	type Country = { id: string; name: string };

	type Props = {
		autoHighlight?: boolean;
		selectionMode?: 'single' | 'multiple';
		/** The items with the `disabled` prop. */
		disabledIds?: string[];
		/** The keys in the `disabledKeys` prop of the list. */
		disabledKeys?: string[];
		/** Replaces the items and stops the local filter, as a server that sends results does. */
		remote?: Country[];
		virtualized?: boolean;
		withCreate?: boolean;
		onCreate?: () => void;
	};

	let {
		autoHighlight,
		selectionMode = 'single',
		disabledIds = [],
		disabledKeys,
		remote,
		virtualized = false,
		withCreate = false,
		onCreate
	}: Props = $props();

	const countries: Country[] = [
		{ id: 'ar', name: 'Argentina' },
		{ id: 'br', name: 'Brazil' },
		{ id: 'fr', name: 'France' },
		{ id: 'it', name: 'Italy' },
		{ id: 'jp', name: 'Japan' },
		{ id: 'es', name: 'Spain' },
		{ id: 'us', name: 'United States' }
	];

	let value = $state<string | number | null | (string | number)[]>(
		(() => (selectionMode === 'multiple' ? [] : null))()
	);
	const items = $derived(remote ?? countries);
</script>

{#snippet row(country: Country)}
	<ComboBox.Item
		id={country.id}
		textValue={country.name}
		disabled={disabledIds.includes(country.id)}
		style="height: 24px"
	>
		{country.name}
	</ComboBox.Item>
{/snippet}

{#snippet create()}
	{#if withCreate}
		<ComboBox.Item id="create" textValue="Create" onAction={() => onCreate?.()}
			>Create</ComboBox.Item
		>
	{/if}
{/snippet}

<ComboBox.Root
	{autoHighlight}
	{selectionMode}
	{items}
	bind:value
	filter={remote ? null : undefined}
	filterActionItems={!withCreate}
>
	<ComboBox.Input aria-label="Country" />
	<ComboBox.Popover>
		{#if virtualized}
			<ComboBox.List virtualizer={{ rowHeight: 24 }} style="max-height: 72px; overflow: auto">
				{#snippet children(country: Country)}
					{@render row(country)}
				{/snippet}
			</ComboBox.List>
		{:else}
			<ComboBox.List {disabledKeys} header={create}>
				{#each items as country (country.id)}
					{@render row(country)}
				{/each}
			</ComboBox.List>
		{/if}
	</ComboBox.Popover>
</ComboBox.Root>

<output data-value>{JSON.stringify(value)}</output>

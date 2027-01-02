<script lang="ts">
	import ComboBox from '../combobox/index.js';
	import Select from '../select/index.js';

	let {
		kind,
		scrollsOn = 'list',
		rows = 60
	}: {
		kind: 'ComboBox' | 'Select';
		/** The part that the classes of the application make scroll. */
		scrollsOn?: 'list' | 'panel';
		rows?: number;
	} = $props();

	const fruits = $derived(
		Array.from({ length: rows }, (_, index) => ({
			id: `fruit-${index + 1}`,
			name: `Fruit ${index + 1}`
		}))
	);
</script>

{#if kind === 'ComboBox'}
	<ComboBox.Root trigger="press" aria-label="Fruit">
		<ComboBox.Input aria-label="Fruit" />
		<ComboBox.Trigger data-testid="open" />
		<ComboBox.Popover class="fit-panel fit-panel-{scrollsOn}">
			<ComboBox.List class="fit-list-{scrollsOn}">
				{#each fruits as fruit (fruit.id)}
					<ComboBox.Item id={fruit.id} textValue={fruit.name}>{fruit.name}</ComboBox.Item>
				{/each}
			</ComboBox.List>
		</ComboBox.Popover>
	</ComboBox.Root>
{:else}
	<Select.Root aria-label="Fruit" defaultValue="fruit-{rows}">
		<Select.Trigger data-testid="open"><Select.Value /></Select.Trigger>
		<Select.Popover class="fit-panel fit-panel-{scrollsOn}">
			<Select.List class="fit-list-{scrollsOn}">
				{#each fruits as fruit (fruit.id)}
					<Select.Item id={fruit.id}>{fruit.name}</Select.Item>
				{/each}
			</Select.List>
		</Select.Popover>
	</Select.Root>
{/if}

<style>
	:global(.fit-panel) {
		padding: 12px;
		border: 3px solid;
		box-sizing: border-box;
		background: white;
	}

	:global(.fit-panel-panel),
	:global(.fit-list-list) {
		overflow-y: auto;
	}

	:global([role='option']) {
		height: 24px;
	}
</style>

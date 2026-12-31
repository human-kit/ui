<script lang="ts">
	import Autocomplete from '../index.js';

	type Props = { count?: number; disabledKeys?: string[]; disabledIds?: string[] };

	let { count = 2000, disabledKeys = [], disabledIds = [] }: Props = $props();

	type Embryo = { id: string; name: string };

	const embryos: Embryo[] = $derived(
		Array.from({ length: count }, (_, index) => ({
			id: `E-${String(index + 1).padStart(4, '0')}`,
			name: `Embryo ${String(index + 1).padStart(4, '0')}`
		}))
	);

	let selected = $state<(string | number)[]>([]);
</script>

<Autocomplete.Root items={embryos} aria-label="Embryos">
	<Autocomplete.Input aria-label="Search embryos" />
	<Autocomplete.Status />
	<Autocomplete.List
		virtualizer={{ rowHeight: 24, overscan: 2 }}
		{disabledKeys}
		onChange={(value) => (selected = Array.from(value))}
		class="virtual-autocomplete"
	>
		{#snippet children(embryo: Embryo)}
			<Autocomplete.Item
				id={embryo.id}
				textValue={embryo.name}
				disabled={disabledIds.includes(embryo.id)}
			>
				{embryo.name}
			</Autocomplete.Item>
		{/snippet}
		{#snippet empty()}
			<Autocomplete.Empty>No embryos found</Autocomplete.Empty>
		{/snippet}
	</Autocomplete.List>
</Autocomplete.Root>

<output data-testid="selected">{selected.join(',')}</output>

<style>
	:global(.virtual-autocomplete) {
		display: flex;
		flex-direction: column;
		height: 240px;
		overflow-y: auto;
	}

	:global(.virtual-autocomplete [role='option']) {
		height: 24px;
		flex-shrink: 0;
	}
</style>

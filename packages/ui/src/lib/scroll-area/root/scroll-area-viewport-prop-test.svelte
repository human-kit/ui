<script lang="ts">
	import { ListBox } from '../../listbox/index.js';
	import { ScrollArea } from '../index.js';

	let { count = 1000, attached = true }: { count?: number; attached?: boolean } = $props();

	const items = $derived(
		Array.from({ length: count }, (_, index) => ({ id: index, name: `Row ${index}` }))
	);
	let list = $state<HTMLElement>();
</script>

<ScrollArea.Root viewport={attached ? list : null} data-testid="root" style="width: 200px">
	<ListBox.Root
		bind:element={list}
		{items}
		getItemKey={(item) => item.id}
		virtualizer={{}}
		aria-label="Rows"
		data-testid="viewport"
		style="max-height: 200px; overflow-y: auto"
	>
		{#snippet children(item: { id: number; name: string })}
			<ListBox.Item id={item.id} textValue={item.name}>
				<div style="height: 20px">{item.name}</div>
			</ListBox.Item>
		{/snippet}
	</ListBox.Root>
	<ScrollArea.Scrollbar data-testid="bar-y" style="width: 10px">
		<ScrollArea.Thumb data-testid="thumb-y" />
	</ScrollArea.Scrollbar>
</ScrollArea.Root>

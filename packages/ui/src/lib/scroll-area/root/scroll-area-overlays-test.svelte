<script lang="ts">
	import { Dialog } from '../../dialog/index.js';
	import { Select } from '../../select/index.js';
	import { ScrollArea } from '../index.js';

	let { open = true }: { open?: boolean } = $props();

	const items = Array.from({ length: 40 }, (_, index) => ({
		id: `item-${index}`,
		name: `Item ${index}`
	}));
	let list = $state<HTMLElement | null>(null);
</script>

<Dialog.Root {open}>
	<Dialog.Content data-testid="dialog">
		<Dialog.Title>Terms</Dialog.Title>
		<ScrollArea.Root data-testid="root" style="width: 200px">
			<ScrollArea.Viewport data-testid="viewport" aria-label="Terms" style="height: 100px">
				<div style="height: 500px">Text</div>
			</ScrollArea.Viewport>
			<ScrollArea.Scrollbar data-testid="bar-y" style="width: 10px">
				<ScrollArea.Thumb data-testid="thumb-y" />
			</ScrollArea.Scrollbar>
		</ScrollArea.Root>
		<Select.Root {items}>
			<Select.Label>Item</Select.Label>
			<Select.Trigger data-testid="trigger"><Select.Value /></Select.Trigger>
			<Select.Popover data-testid="popover">
				<!-- The list is the scroller of its area. -->
				<ScrollArea.Root viewport={list} data-testid="select-root">
					<div bind:this={list} data-testid="select-viewport" style="height: 120px; overflow: auto">
						<Select.List {items}>
							{#snippet children(item: { id: string; name: string })}
								<Select.Item id={item.id} textValue={item.name}>{item.name}</Select.Item>
							{/snippet}
						</Select.List>
					</div>
					<ScrollArea.Scrollbar data-testid="select-bar" style="width: 10px">
						<ScrollArea.Thumb />
					</ScrollArea.Scrollbar>
				</ScrollArea.Root>
			</Select.Popover>
		</Select.Root>
	</Dialog.Content>
</Dialog.Root>

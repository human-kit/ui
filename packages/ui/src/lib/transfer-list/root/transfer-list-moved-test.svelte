<script lang="ts">
	import { TransferList } from '../index.js';
	import type { TransferListKey, TransferListMoveDetails } from './types.js';

	type Row = { id: string; name: string };

	type Props = {
		value?: TransferListKey[];
		controlledValue?: boolean;
		virtualized?: boolean;
		count?: number;
		onChange?: (value: TransferListKey[], details: TransferListMoveDetails) => void;
	};

	let {
		value = $bindable([]),
		controlledValue,
		virtualized = false,
		count = 60,
		onChange
	}: Props = $props();

	const items: Row[] = $derived(
		Array.from({ length: count }, (_, index) => ({ id: `r${index}`, name: `Row ${index}` }))
	);
	const virtualizer = $derived(virtualized ? { rowHeight: 24, overscan: 2 } : undefined);
</script>

<!-- An outer scroller, and a page that scrolls: a move must leave the two where they are. -->
<div data-testid="outer" style="height: 200px; width: 400px; overflow: auto;">
	<div style="height: 60px"></div>
	<TransferList.Root {items} bind:value {controlledValue} {onChange}>
		<TransferList.MoveSelected to="target">Add</TransferList.MoveSelected>
		<TransferList.MoveAll to="target">Add all</TransferList.MoveAll>
		<TransferList.MoveSelected to="source">Remove</TransferList.MoveSelected>
		<TransferList.Source label="Available" {virtualizer} class="moved-list">
			{#snippet children(row: Row)}
				<TransferList.Item item={row} textValue={row.name}>{row.name}</TransferList.Item>
			{/snippet}
		</TransferList.Source>
		<TransferList.Target label="Selected" {virtualizer} class="moved-list">
			{#snippet children(row: Row)}
				<TransferList.Item item={row} textValue={row.name}>{row.name}</TransferList.Item>
			{/snippet}
		</TransferList.Target>
		<TransferList.MoveUp>Up</TransferList.MoveUp>
	</TransferList.Root>
	<div style="height: 400px"></div>
</div>
<div style="height: 3000px"></div>

<style>
	:global(.moved-list) {
		height: 120px;
		overflow-y: auto;
		scroll-behavior: smooth;
	}

	:global(.moved-list [role='option']) {
		height: 24px;
	}
</style>

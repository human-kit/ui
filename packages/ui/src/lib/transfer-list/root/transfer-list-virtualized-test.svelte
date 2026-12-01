<script lang="ts">
	import { TransferList } from '../index.js';

	type Donor = { id: string; name: string };

	const donors: Donor[] = Array.from({ length: 2000 }, (_, index) => ({
		id: `D-${String(index + 1).padStart(4, '0')}`,
		name: `Donor ${String(index + 1).padStart(4, '0')}`
	}));
</script>

<TransferList.Root items={donors} moveShortcut>
	<TransferList.Source
		label="Available"
		virtualizer={{ rowHeight: 24, overscan: 2 }}
		class="virtual-transfer-list"
	>
		{#snippet children(donor: Donor)}
			<TransferList.Item item={donor} textValue={donor.name}>{donor.name}</TransferList.Item>
		{/snippet}
	</TransferList.Source>

	<TransferList.Target
		label="Selected"
		virtualizer={{ rowHeight: 24, overscan: 2 }}
		class="virtual-transfer-list"
	>
		{#snippet children(donor: Donor)}
			<TransferList.Item item={donor} textValue={donor.name}>{donor.name}</TransferList.Item>
		{/snippet}
	</TransferList.Target>
</TransferList.Root>

<button type="button" data-testid="outside">Outside</button>

<style>
	:global(.virtual-transfer-list) {
		display: flex;
		flex-direction: column;
		height: 240px;
		overflow-y: auto;
	}

	:global(.virtual-transfer-list [role='option']) {
		height: 24px;
		flex-shrink: 0;
	}
</style>

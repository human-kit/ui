<script lang="ts">
	import { Select } from '../index.js';
	import type { SelectKey } from '../types.js';

	type Props = {
		count?: number;
		defaultValue?: SelectKey | null;
	};

	let { count = 2000, defaultValue = null }: Props = $props();

	type Donor = { id: string; label: string };

	const donors: Donor[] = $derived(
		Array.from({ length: count }, (_, index) => ({
			id: `D-${String(index + 1).padStart(4, '0')}`,
			label: `D-${String(index + 1).padStart(4, '0')}`
		}))
	);
</script>

<Select.Root items={donors} {defaultValue} aria-label="Donor">
	<Select.Trigger class="select-trigger">
		<Select.Value />
	</Select.Trigger>
	<Select.Popover>
		<Select.List
			items={donors}
			virtualizer={{ rowHeight: 24, overscan: 2 }}
			style="max-height: 240px; overflow-y: auto; display: flex; flex-direction: column;"
		>
			{#snippet children(donor: Donor)}
				<Select.Item id={donor.id} style="height: 24px; flex-shrink: 0;">{donor.label}</Select.Item>
			{/snippet}
		</Select.List>
	</Select.Popover>
</Select.Root>

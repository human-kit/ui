<script lang="ts" generics="V extends string">
	import { Select } from '@human-kit/ui';
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';

	let {
		label,
		value,
		options,
		onchange,
		hideLabel = false
	}: {
		label: string;
		value: V;
		options: readonly { id: V; name: string }[];
		onchange: (next: V) => void;
		hideLabel?: boolean;
	} = $props();
</script>

<div class="k-field max-w-full min-w-0">
	{#if !hideLabel}<span class="k-label">{label}</span>{/if}
	<Select.Root
		{value}
		items={[...options]}
		aria-label={label}
		onChange={(next) => {
			const found = options.find((option) => option.id === next);
			if (found) onchange(found.id);
		}}
	>
		<Select.Trigger class="k-btn k-trigger min-w-0 justify-between">
			<span class="truncate"><Select.Value /></span>
			<ChevronDown class="size-3.5 shrink-0" />
		</Select.Trigger>
		<Select.Popover class="k-popup min-w-(--trigger-width)">
			<Select.List class="outline-none">
				{#each options as option (option.id)}
					<Select.Item id={option.id} textValue={option.name} class="k-item">
						{option.name}
						<Check class="k-check size-3.5" />
					</Select.Item>
				{/each}
			</Select.List>
		</Select.Popover>
	</Select.Root>
</div>

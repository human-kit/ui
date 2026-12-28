<script lang="ts" generics="V extends string">
	import { Toggle, ToggleGroup } from '@human-kit/ui';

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
	<ToggleGroup.Root
		selectionMode="single"
		disallowEmptySelection
		value={[value]}
		onChange={(next) => {
			const found = options.find((option) => option.id === next[0]);
			if (found) onchange(found.id);
		}}
		aria-label={label}
		class="k-seg"
	>
		{#each options as option (option.id)}
			<Toggle.Root value={option.id} class="k-seg-item">{option.name}</Toggle.Root>
		{/each}
	</ToggleGroup.Root>
</div>

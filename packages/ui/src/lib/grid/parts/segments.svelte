<!-- One of a few choices that are all in sight, with the ToggleGroup of the library. -->
<script lang="ts">
	import * as ToggleGroup from '../../toggle-group/index.parts.js';

	let {
		label,
		value,
		options,
		onchange
	}: {
		label: string;
		value: string;
		/** `mark` puts a dot after the text, and `name` is then the text for a screen reader. */
		options: readonly { value: string; text: string; mark?: boolean; name?: string }[];
		onchange: (value: string) => void;
	} = $props();
	const chosen = $derived([value]);
</script>

<ToggleGroup.Root
	class="hkg-segments"
	aria-label={label}
	selectionMode="single"
	disallowEmptySelection
	value={chosen}
	onChange={([next]) => next !== undefined && next !== value && onchange(String(next))}
>
	{#each options as option (option.value)}
		<ToggleGroup.Item class="hkg-segment" value={option.value} aria-label={option.name}>
			{option.text}{#if option.mark}<span aria-hidden="true"> •</span>{/if}
		</ToggleGroup.Item>
	{/each}
</ToggleGroup.Root>

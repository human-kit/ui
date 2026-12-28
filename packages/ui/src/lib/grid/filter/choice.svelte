<!-- One choice from a short list, with the Select of the library. -->
<script lang="ts">
	import { Select } from '../../select/index.js';

	let {
		label,
		value,
		options,
		onchange,
		grow = false
	}: {
		label: string;
		value: string;
		options: readonly (readonly [value: string, text: string])[];
		onchange: (value: string) => void;
		grow?: boolean;
	} = $props();
	const text = $derived(options.find(([v]) => v === value)?.[1] ?? '');
</script>

<Select.Root
	{value}
	aria-label={label}
	onChange={(next) => next !== null && onchange(String(next))}
>
	<Select.Trigger class="hkg-select {grow ? 'hkg-grow' : ''}">{text}</Select.Trigger>
	<Select.Popover class="hkg-options">
		<Select.List>
			{#each options as [id, name] (id)}
				<Select.Item {id} class="hkg-option">{name}</Select.Item>
			{/each}
		</Select.List>
	</Select.Popover>
</Select.Root>

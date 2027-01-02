<!-- One choice from a short list, with the Select of the library. -->
<script lang="ts">
	import * as Select from '../../select/index.parts.js';
	import Icon from '../icon.svelte';

	let {
		label,
		value,
		options,
		onchange,
		grow = false,
		id,
		text = '',
		disabled = false,
		...rest
	}: {
		/** The name for a screen reader. Without it, give the id of the element with the name in `id`. */
		label?: string;
		value: string;
		options: readonly (readonly [value: string, text: string])[];
		onchange: (value: string) => void;
		/** As wide as its place. */
		grow?: boolean;
		/** The id of the button, for the `for` of a label. */
		id?: string;
		/** Shows while no option has the value. */
		text?: string;
		disabled?: boolean;
		[attribute: `data-${string}`]: unknown;
	} = $props();
	const shown = $derived(options.find(([v]) => v === value)?.[1] ?? text);
</script>

<Select.Root
	{value}
	{disabled}
	controlledValue
	aria-label={label}
	onChange={(next) => next !== null && onchange(String(next))}
>
	<Select.Trigger {...rest} {id} class="hkg-select {grow ? 'hkg-grow' : ''}">
		<span>{shown}</span>
		<Icon name="down" />
	</Select.Trigger>
	<Select.Popover class="hkg-options">
		<Select.List>
			{#each options as [key, name] (key)}
				<Select.Item id={key} class="hkg-option">
					{name}
					<span class="hkg-mark" aria-hidden="true">
						{#if key === value}<Icon name="check" />{/if}
					</span>
				</Select.Item>
			{/each}
		</Select.List>
	</Select.Popover>
</Select.Root>

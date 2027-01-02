<script lang="ts">
	import { keyLabels } from '../keys.js';
	import type { CommandShortcutProps } from '../types.js';

	/**
	 * Command.Shortcut — shows a shortcut with the names of the keys on this device. A screen reader
	 * skips it: the row and the trigger tell it with `aria-keyshortcuts`.
	 */
	let {
		keys,
		children,
		class: className,
		keyClass,
		element = $bindable(),
		...props
	}: CommandShortcutProps = $props();

	const labels = $derived(keyLabels(keys));
</script>

<span
	aria-hidden="true"
	{...props}
	bind:this={element}
	class={className}
	data-command-shortcut="true"
>
	{#if children}
		{@render children(labels)}
	{:else}
		{#each labels as label, index (index)}<kbd class={keyClass}>{label}</kbd>{/each}
	{/if}
</span>

<script lang="ts">
	import type { AccordionHeaderProps } from '../types.js';
	import { useAccordionContext } from '../root/context.svelte.js';
	import { useAccordionItemContext } from '../item/context.js';

	let {
		level = 3,
		children,
		class: className = '',
		element = $bindable<HTMLHeadingElement | null>(null),
		...restProps
	}: AccordionHeaderProps = $props();

	const accordion = useAccordionContext();
	const item = useAccordionItemContext();

	const tag = $derived(`h${level}` as const);

	const open = $derived(accordion.isOpen(item.value));
	const disabled = $derived(accordion.isItemDisabled(item.value));
</script>

<svelte:element
	this={tag}
	{...restProps}
	bind:this={element}
	class={className}
	data-accordion-header="true"
	data-open={open || undefined}
	data-disabled={disabled || undefined}
>
	{@render children?.()}
</svelte:element>

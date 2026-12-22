<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { usePreviewCardContext } from '../root/context.svelte.js';

	/**
	 * PreviewCard.Arrow - The mark of the card toward the link. Put it in the PreviewCard.Content,
	 * which moves it along its edge.
	 */
	type PreviewCardArrowProps = {
		/** The shape, such as an SVG. Without it, use the CSS of the element. */
		children?: Snippet;
		/** The CSS class names of the arrow. */
		class?: string;
		/** A bindable reference to the arrow element. */
		element?: HTMLSpanElement | null;
	} & Omit<HTMLAttributes<HTMLSpanElement>, 'class' | 'children' | 'aria-hidden'>;

	let {
		children,
		class: className,
		style,
		element = $bindable<HTMLSpanElement | null>(null),
		...restProps
	}: PreviewCardArrowProps = $props();

	const card = usePreviewCardContext('PreviewCard.Arrow');

	$effect(() => {
		card.arrow = element;
		return () => (card.arrow = null);
	});
</script>

<span
	{...restProps}
	bind:this={element}
	class={className}
	{style}
	style:position="absolute"
	aria-hidden="true"
	data-preview-card-arrow="true"
>
	{@render children?.()}
</span>

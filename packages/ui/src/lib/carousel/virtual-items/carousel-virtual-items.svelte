<script lang="ts" generics="T">
	import { untrack } from 'svelte';
	import { useCarouselState } from '../root/context.js';
	import { modulo } from '../root/geometry.js';
	import type { CarouselVirtualItemsProps } from '../types.js';
	import { SlideWindow, type VirtualSource } from './slide-window.svelte.js';

	/**
	 * Carousel.VirtualItems — the slides of a long list.
	 *
	 * Only the slides near the viewport are in the page. Each one measures itself, thus the slides
	 * can have different sizes. The slide with the focus stays in the page until the focus leaves.
	 */
	let { items, children, getKey, estimateSize, overscan }: CarouselVirtualItemsProps<T> = $props();

	const carousel = useCarouselState('Carousel.VirtualItems');
	const slides = new SlideWindow(carousel);

	function keyOf(item: T, index: number): string | number {
		if (getKey) return getKey(item, index);
		const id = (item as { id?: unknown } | null)?.id;
		return typeof id === 'string' || typeof id === 'number' ? id : index;
	}

	function readSource(): VirtualSource {
		const list = items;
		return {
			count: list.length,
			overscan,
			keyAt: (index) => keyOf(list[index], index),
			estimate: (index) => estimateSize?.(list[index], index)
		};
	}

	untrack(() => slides.update(readSource()));

	// The slides in the order of the page. The window can be from before a change of the items.
	const rendered = $derived.by(() => {
		const { from, to } = slides.slots;
		const count = items.length;
		const indexes: number[] = [];
		for (let slot = from; slot <= to && indexes.length < count; slot++) {
			if (carousel.loops) indexes.push(modulo(slot, count));
			else if (slot < count) indexes.push(slot);
		}
		const { pinned } = slides;
		if (pinned !== null && pinned < count && !indexes.includes(pinned)) {
			// On the side that it left: the element with the focus must not move in the page.
			if (pinned < indexes[0]) indexes.unshift(pinned);
			else indexes.push(pinned);
		}
		return indexes;
	});

	let mounted = false;
	// Before the page: the window must be the one of the new items, thus the slides in view stay.
	$effect.pre(() => {
		// `readSource` reads the props. The setup did the first one.
		const source = readSource();
		if (mounted) untrack(() => slides.update(source));
		mounted = true;
	});
	$effect(() => {
		void rendered;
		untrack(() => carousel.placeWindow());
	});
</script>

{#each rendered as index (keyOf(items[index], index))}
	{@render children(items[index], index)}
{/each}

<script lang="ts">
	import { useSortableListContext, useSortableRootContext } from '../root/context.js';
	import type { SortableDropIndicatorProps } from '../types.js';

	/**
	 * Sortable.DropIndicator — the line where the item lands.
	 *
	 * Put one in each list. It is in the document only while its list is the target of a drag. It
	 * is `position: absolute`, at the place of the drop, thus give the list `position: relative`.
	 * The line takes no room. It is optional: the items can make room with `--sortable-shift`
	 * instead. The line uses the rects of the pick-up, thus use it with items that do not move.
	 * Give it a thickness and a color with a class.
	 */
	let {
		children,
		class: className = '',
		style,
		...restProps
	}: SortableDropIndicatorProps = $props();

	const root = useSortableRootContext('Sortable.DropIndicator');
	const list = useSortableListContext('Sortable.DropIndicator');

	let indicatorRef: HTMLDivElement | null = $state(null);
	let position = $state<{ x: number; y: number } | null>(null);

	const drag = $derived(root.drag);
	const geometry = $derived(drag?.target?.listId === list.id ? drag.indicator : null);

	// The root gives the line in viewport coordinates. The line is absolute, thus it goes to the
	// coordinates of the box it is positioned in, with the scroll of that box.
	$effect(() => {
		const node = indicatorRef;
		const line = geometry;
		if (!node || !line) {
			position = null;
			return;
		}
		const doc = node.ownerDocument;
		const parent = node.offsetParent as HTMLElement | null;
		const view = doc.defaultView;
		const isStaticBody =
			!parent || (parent === doc.body && view?.getComputedStyle(parent).position === 'static');
		if (isStaticBody) {
			position = { x: line.x + (view?.scrollX ?? 0), y: line.y + (view?.scrollY ?? 0) };
		} else {
			const rect = parent.getBoundingClientRect();
			position = {
				x: line.x - rect.left - parent.clientLeft + parent.scrollLeft,
				y: line.y - rect.top - parent.clientTop + parent.scrollTop
			};
		}
	});

	// A keyboard drag can move the line out of the screen.
	$effect(() => {
		if (!indicatorRef || !position || drag?.reason !== 'keyboard') return;
		indicatorRef.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
	});

	const inlineStyle = $derived.by(() => {
		if (!geometry) return undefined;
		const x = position?.x ?? 0;
		const y = position?.y ?? 0;
		const length = geometry.orientation === 'vertical' ? 'width' : 'height';
		return (
			`position: absolute; left: ${x}px; top: ${y}px; ${length}: ${geometry.size}px;` +
			` pointer-events: none; --sortable-indicator-x: ${x}px; --sortable-indicator-y: ${y}px;` +
			` --sortable-indicator-size: ${geometry.size}px;` +
			`${position ? '' : ' visibility: hidden;'}${style ? ` ${style}` : ''}`
		);
	});
</script>

{#if geometry}
	<div
		{...restProps}
		bind:this={indicatorRef}
		aria-hidden="true"
		class={className}
		style={inlineStyle}
		data-sortable-drop-indicator="true"
		data-orientation={geometry.orientation}
		data-index={drag?.target?.index}
	>
		{@render children?.()}
	</div>
{/if}

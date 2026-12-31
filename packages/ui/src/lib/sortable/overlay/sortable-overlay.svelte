<script lang="ts">
	import { getFloatingLayerZIndex } from '../../primitives/layer-stack.js';
	import { useSortableRootContext, type SortableRootPart } from '../root/context.js';
	import type { SortableOverlayProps, SortableOverlayRenderState } from '../types.js';
	import { copyItem } from './copy-item.js';

	/**
	 * Sortable.Overlay — a copy of the item that follows the pointer during a drag.
	 *
	 * Without `children` it holds a copy of the element of the item, with `data-sortable-copy`.
	 * It is in the document only during a pointer drag. It is `position: fixed`, with the size of
	 * the item and the `z-index` of a popover, and it moves with `--sortable-overlay-x` and
	 * `--sortable-overlay-y`. With an overlay the item that stays at its place shows `data-placeholder`. A keyboard drag shows no
	 * overlay: the item moves to its target with `--sortable-drag-x` and `--sortable-drag-y`. An ancestor with a `transform` moves a fixed
	 * element, thus put the overlay in a `Portal` in that case: `<Portal><Sortable.Overlay /></Portal>`
	 * inside the root. The context of the root goes through the portal.
	 */
	let { children, class: className = '', style, ...restProps }: SortableOverlayProps = $props();

	const root = useSortableRootContext('Sortable.Overlay') as SortableRootPart;

	let overlayRef: HTMLDivElement | null = $state(null);
	const registration = root.registerOverlay(() => overlayRef);
	$effect(() => registration.unregister);

	const drag = $derived(root.isPointerDrag ? root.drag : null);
	const renderState: SortableOverlayRenderState | null = $derived(
		drag ? { itemId: drag.itemId, listId: drag.from.listId, canDrop: drag.target !== null } : null
	);

	// The root writes the position at each move. A new overlay element needs the first one.
	$effect(() => {
		if (overlayRef) registration.paint();
	});

	// The `z-index` of the floating layers: without one, a column or a row with a `z-index` covers
	// the overlay. Read at each drag, for a dialog that opened after the mount. Your `style` wins.
	const zIndex = $derived(drag ? getFloatingLayerZIndex() : 0);
	const inlineStyle = $derived(
		`z-index: ${zIndex};` +
			' position: fixed; top: 0; left: 0; margin: 0; pointer-events: none; box-sizing: border-box;' +
			' width: var(--sortable-overlay-width); height: var(--sortable-overlay-height);' +
			' transform: translate3d(var(--sortable-overlay-x), var(--sortable-overlay-y), 0);' +
			`${style ? ` ${style}` : ''}`
	);
</script>

{#if renderState}
	<div
		{...restProps}
		bind:this={overlayRef}
		aria-hidden="true"
		inert
		class={className}
		style={inlineStyle}
		data-sortable-overlay="true"
		data-can-drop={renderState.canDrop || undefined}
	>
		{#if children}
			{@render children(renderState)}
		{:else}
			<div style="display: contents" use:copyItem={root.dragElement()}></div>
		{/if}
	</div>
{/if}

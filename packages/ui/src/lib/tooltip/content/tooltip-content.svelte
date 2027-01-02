<script lang="ts" module>
	// The props that the panel renders itself: a prop of the consumer under one of these names
	// gives way, as it did to the attributes after a spread.
	const OWN_PROPS = new Set<string | symbol>([
		'id',
		'role',
		'aria-hidden',
		'data-tooltip-content',
		'data-state',
		'data-entering',
		'data-exiting',
		'data-starting-style',
		'data-ending-style',
		'data-instant',
		'data-placement',
		'onpointerenter',
		'onpointerleave'
	]);
</script>

<script lang="ts">
	import { floating, type FloatingAnchor } from '../../primitives/floating.js';
	import { stopRest, syncRest, type RestOwner } from '../../primitives/rest-props.svelte.js';
	import { getFloatingLayerZIndex, layerStyle } from '../../primitives/layer-stack.js';
	import { createPresence } from '../../primitives/presence.svelte.js';
	import { restingRectOf } from '../../internal/resting-rect.js';
	import { Portal } from '../../portal/index.js';
	import { useTooltipContext } from '../root/context.js';
	import type { TooltipContentProps } from '../types.js';

	/**
	 * Tooltip.Content — the floating panel with the description.
	 *
	 * It is `role="tooltip"`, and the trigger points at it with `aria-describedby` while it is in
	 * the DOM. It takes no focus and it holds no control: a screen reader reads it as a
	 * description of the trigger, and nothing else. The pointer can rest on it, thus the user can
	 * read it to the end.
	 */
	let {
		offset = 8,
		placement = 'top',
		shouldFlip = true,
		boundaryElement = null,
		followPointer,
		children,
		element = $bindable(),
		onpointerenter,
		onpointerleave,
		style,
		...restProps
	}: TooltipContentProps = $props();

	const ctx = useTooltipContext('Tooltip.Content');

	let contentRef: HTMLDivElement | null = $state(null);
	let resolvedPlacement = $state<'top' | 'right' | 'bottom' | 'left'>('top');
	// Resolved when the tooltip opens, thus it draws above the topmost dialog of that moment.
	let zIndex = $state(getFloatingLayerZIndex());
	const panelStyle = $derived(layerStyle(zIndex, style));
	// The last position of the pointer on the trigger, for a panel that follows it. Null while
	// the pointer was never on the trigger: a keyboard focus opened the tooltip.
	let pointerPosition = $state<{ x: number; y: number } | null>(null);

	$effect(() => {
		element = contentRef;
		ctx.setContentRef(contentRef);
		return () => {
			ctx.setContentRef(null);
		};
	});

	// The props of the consumer, `class` among them, go to the panel by hand instead of with a
	// spread: a spread brings a large part of the runtime of Svelte into every app with a tooltip
	// (see `syncRest`). The panel is new on each open, thus so is the record of what was applied.
	$effect(() => {
		const node = contentRef;
		if (!node) return;
		const owner: RestOwner = { rest: null };
		$effect(() => {
			syncRest(owner, node, restProps, OWN_PROPS);
		});
		return () => stopRest(owner);
	});

	// By hand too: a dynamic `style` attribute brings the style runtime of Svelte.
	$effect(() => {
		if (contentRef) contentRef.style.cssText = panelStyle;
	});

	function resolvePlacementSide(value: string) {
		const side = value.split(/[-\s]/)[0];
		return side === 'top' || side === 'right' || side === 'left' ? side : 'bottom';
	}

	// A panel that follows the pointer is anchored to a point on the trigger: the pointer on
	// the axes that follow, and the extent of the trigger on the axis that does not.
	$effect(() => {
		const trigger = ctx.triggerRef;
		if (!trigger || !followPointer) {
			pointerPosition = null;
			return;
		}
		const handleMove = (event: PointerEvent) => {
			if (event.pointerType === 'touch') return;
			pointerPosition = { x: event.clientX, y: event.clientY };
		};
		// A pointer that leaves the trigger with no tooltip open takes its position away, so a
		// later keyboard focus does not open the tooltip where the pointer was.
		const handleLeave = () => {
			if (!presence.isMounted) pointerPosition = null;
		};
		trigger.addEventListener('pointermove', handleMove);
		trigger.addEventListener('pointerleave', handleLeave);
		return () => {
			trigger.removeEventListener('pointermove', handleMove);
			trigger.removeEventListener('pointerleave', handleLeave);
		};
	});

	// The position belongs to one open. Once the panel is gone, the next open starts at the center
	// of the trigger, unless the pointer moves on the trigger again.
	$effect(() => {
		if (!presence.isMounted) pointerPosition = null;
	});

	const anchor = $derived.by<FloatingAnchor>(() => {
		const trigger = ctx.triggerRef;
		if (!trigger || !followPointer || !pointerPosition) return trigger;
		const { x, y } = pointerPosition;
		const axis = followPointer;
		return {
			contextElement: trigger,
			getBoundingClientRect() {
				const rect = restingRectOf(trigger);
				const left = axis === 'y' ? rect.left : x;
				const top = axis === 'x' ? rect.top : y;
				const width = axis === 'y' ? rect.width : 0;
				const height = axis === 'x' ? rect.height : 0;
				return new DOMRect(left, top, width, height);
			}
		};
	});

	function handlePointerEnter(
		event: PointerEvent & { currentTarget: EventTarget & HTMLDivElement }
	) {
		onpointerenter?.(event);
		ctx.handleContentPointerEnter(event);
	}

	function handlePointerLeave(
		event: PointerEvent & { currentTarget: EventTarget & HTMLDivElement }
	) {
		onpointerleave?.(event);
		ctx.handleContentPointerLeave(event);
	}

	// Mounted through the exit animation, with the phases timed from the CSS motion of the panel.
	const presence = createPresence(
		() => ctx.isOpen,
		() => {
			// `data-instant` can come in the middle of the exit, when the next tooltip shows. The exit
			// then reads its motion again, and ends at once when the CSS has none for that state.
			void ctx.isInstant;
			return contentRef;
		},
		{
			onOpen: () => {
				zIndex = getFloatingLayerZIndex();
			}
		}
	);
</script>

{#if presence.isMounted}
	<Portal>
		<div
			bind:this={contentRef}
			id={ctx.contentId}
			role="tooltip"
			aria-hidden={ctx.isOpen ? undefined : 'true'}
			data-tooltip-content="true"
			data-state={ctx.isOpen ? 'open' : 'closed'}
			data-entering={presence.isEntering || undefined}
			data-exiting={presence.isExiting || undefined}
			data-starting-style={presence.isStarting || undefined}
			data-ending-style={presence.isExiting || undefined}
			data-instant={ctx.isInstant || undefined}
			data-placement={resolvedPlacement}
			use:floating={{
				anchor,
				offset,
				placement,
				shouldFlip,
				boundaryElement,
				arrow: ctx.arrowRef,
				style: panelStyle,
				onPositionUpdate: (_, __, finalPlacement) => {
					resolvedPlacement = resolvePlacementSide(finalPlacement);
				}
			}}
			style="position: fixed;"
			onpointerenter={handlePointerEnter}
			onpointerleave={handlePointerLeave}
		>
			{@render children?.()}
		</div>
	</Portal>
{/if}

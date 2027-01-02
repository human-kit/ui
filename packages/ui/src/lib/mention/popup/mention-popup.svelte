<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import {
		floating,
		type ExtendedPlacement,
		type VirtualElement
	} from '../../primitives/floating.js';
	import { createPresence } from '../../primitives/presence.svelte.js';
	import {
		getFloatingLayerZIndex,
		layerStyle,
		pushCloseRequest
	} from '../../primitives/layer-stack.js';
	import { Portal } from '../../portal/index.js';
	import { useMentionContext } from '../root/context.js';

	type MentionPopupProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
		/**
		 * The position against the caret.
		 * @default 'bottom-start'
		 */
		placement?: ExtendedPlacement;
		/**
		 * The distance from the caret, on the main axis, in pixels.
		 * @default 4
		 */
		offset?: number;
		/**
		 * Moves the popup to the opposite side when the space is not sufficient.
		 * @default true
		 */
		shouldFlip?: boolean;
		/** The element that gives the limits of the position. The default is the viewport. */
		boundaryElement?: Element | null;
		/** The content: `Mention.List`, `Mention.Loading` and `Mention.Empty`. */
		children?: Snippet;
		/** The popup element. */
		element?: HTMLDivElement | null;
	};

	let {
		placement = 'bottom-start',
		offset = 4,
		shouldFlip = true,
		boundaryElement = null,
		children,
		element = $bindable(),
		style,
		onmousedown,
		...restProps
	}: MentionPopupProps = $props();

	const ctx = useMentionContext('Mention.Popup');
	const controller = ctx.controller;

	let popupRef = $state.raw<HTMLDivElement | null>(null);
	let side = $state.raw<'top' | 'right' | 'bottom' | 'left'>('bottom');
	let zIndex = $state.raw(getFloatingLayerZIndex());
	const popupStyle = $derived(layerStyle(zIndex, style));

	$effect(() => {
		element = popupRef;
	});

	// Back on Android closes the suggestions, as `Escape` does, and not a layer around the field.
	const isOpen = $derived(controller.open);
	$effect(() => {
		if (!isOpen) return;
		return untrack(() => pushCloseRequest(() => () => controller.dismiss()));
	});

	const presence = createPresence(
		() => controller.open,
		() => popupRef,
		{
			onOpen: () => {
				zIndex = getFloatingLayerZIndex();
			}
		}
	);

	// The rect of the caret, kept while the popup plays its exit: the mention is gone by then.
	let lastRect: DOMRect | null = null;
	const anchor = $derived.by<VirtualElement>(() => {
		void controller.anchorVersion;
		const contextElement = controller.adapter?.element ?? undefined;
		return {
			contextElement,
			getBoundingClientRect() {
				const rect = controller.anchorRect();
				if (rect) lastRect = rect;
				return lastRect ?? new DOMRect();
			}
		};
	});

	const status = $derived(controller.status);
	const isEmpty = $derived(status === 'ready' && controller.items.length === 0);
	const query = $derived(controller.match?.query ?? '');

	// A press in the popup must not take the focus from the field: the caret stays where it is.
	function handleMouseDown(event: MouseEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		event.preventDefault();
		onmousedown?.(event);
	}
</script>

{#if presence.isMounted}
	<Portal>
		<div
			bind:this={popupRef}
			role="presentation"
			data-mention-popup=""
			data-top-layer=""
			data-state={controller.open ? 'open' : 'closed'}
			data-trigger={controller.match?.trigger}
			data-loading={status === 'loading' || undefined}
			data-error={status === 'error' || undefined}
			data-empty={(isEmpty && query === '') || undefined}
			data-no-results={(isEmpty && query !== '') || undefined}
			data-placement={side}
			data-entering={presence.isEntering || undefined}
			data-exiting={presence.isExiting || undefined}
			data-starting-style={presence.isStarting || undefined}
			data-ending-style={presence.isExiting || undefined}
			use:floating={{
				anchor,
				placement,
				offset,
				shouldFlip,
				boundaryElement,
				style: popupStyle,
				onPositionUpdate: (_x, _y, finalPlacement) => {
					side = finalPlacement.split('-')[0] as typeof side;
				}
			}}
			style={popupStyle}
			onmousedown={handleMouseDown}
			{...restProps}
		>
			{@render children?.()}
		</div>
	</Portal>
{/if}

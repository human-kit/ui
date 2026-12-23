<script lang="ts" generics="Payload = unknown">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { Portal } from '../../portal/index.js';
	import { floating, type ExtendedPlacement } from '../../primitives/floating.js';
	import { getFloatingLayerZIndex, layerStyle } from '../../primitives/layer-stack.js';
	import { createPresence } from '../../primitives/presence.svelte.js';
	import { usePreviewCardContext } from '../root/context.svelte.js';

	/**
	 * PreviewCard.Content - The card. It is in the page only while it is open, and it goes against
	 * the link that opened it. A touch does not open it: its content must also be in the page of
	 * the link.
	 */
	type PreviewCardContentProps = {
		/**
		 * The position against the link.
		 * @default 'bottom'
		 */
		placement?: ExtendedPlacement;
		/**
		 * The distance from the link, on the main axis.
		 * @default 8
		 */
		offset?: number;
		/**
		 * Moves the card to the opposite side when the space is not sufficient.
		 * @default true
		 */
		shouldFlip?: boolean;
		/** The element that gives the limits of the position. */
		boundaryElement?: Element | null;
		/** The content of the card. The snippet gets the `payload` of the link that opened it. */
		children?: Snippet<[{ payload: Payload }]>;
		/** The CSS class names of the card. */
		class?: string;
		/** A bindable reference to the card element. */
		element?: HTMLDivElement | null;
	} & Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'id'>;

	let {
		placement = 'bottom',
		offset = 8,
		shouldFlip = true,
		boundaryElement = null,
		children,
		class: className,
		style,
		element: elementProp = $bindable(),
		onpointerenter: onPointerEnterExternal,
		onpointerleave: onPointerLeaveExternal,
		onfocusin: onFocusInExternal,
		onfocusout: onFocusOutExternal,
		...restProps
	}: PreviewCardContentProps = $props();

	// Kept here too: without a binding, Svelte drops a value written to a prop when the props change.
	let element = $state.raw<HTMLDivElement | null>(null);

	const card = usePreviewCardContext('PreviewCard.Content');

	let side = $state('bottom');
	// Read when the card opens, thus it is above the dialog that is open at that moment.
	let zIndex = $state(0);
	const cardStyle = $derived(layerStyle(zIndex, style));

	const presence = createPresence(
		() => card.isOpen && card.trigger !== null,
		() => {
			// The next card can take the motion away in the middle of the exit: it is measured again.
			void card.isInstant;
			return element;
		},
		{ onOpen: () => (zIndex = getFloatingLayerZIndex()) }
	);

	// The card went from one link to a different one since it opened.
	let isSwitching = $state(false);
	let lastTrigger: HTMLElement | null = null;
	$effect.pre(() => {
		const trigger = card.isOpen ? card.trigger : null;
		if (!trigger) isSwitching = false;
		else if (lastTrigger && lastTrigger !== trigger) isSwitching = true;
		lastTrigger = trigger;
	});

	$effect(() => {
		card.content = element;
		return () => (card.content = null);
	});
</script>

{#if presence.isMounted}
	<Portal>
		<!-- `data-top-layer`: a press on the card does not close the dialog that its link is in. -->
		<div
			role="group"
			aria-labelledby={card.item?.id}
			{...restProps}
			bind:this={() => element, (node) => (elementProp = element = node)}
			id={card.contentId}
			class={className}
			inert={!card.isOpen}
			data-top-layer="true"
			data-preview-card-content="true"
			data-state={card.isOpen ? 'open' : 'closed'}
			data-entering={presence.isEntering || undefined}
			data-exiting={presence.isExiting || undefined}
			data-starting-style={presence.isStarting || undefined}
			data-ending-style={presence.isExiting || undefined}
			data-instant={card.isInstant || undefined}
			data-switching={isSwitching || undefined}
			data-placement={side}
			style={cardStyle}
			use:floating={{
				anchor: card.anchor,
				placement,
				offset,
				shouldFlip,
				boundaryElement,
				arrow: card.arrow,
				style: cardStyle,
				onPositionUpdate: (_x, _y, finalPlacement) => (side = finalPlacement.split('-')[0])
			}}
			onpointerenter={(event) => {
				onPointerEnterExternal?.(event);
				card.enterContent(event);
			}}
			onpointerleave={(event) => {
				onPointerLeaveExternal?.(event);
				card.leaveContent(event);
			}}
			onfocusin={(event) => {
				onFocusInExternal?.(event);
				card.focusContent();
			}}
			onfocusout={(event) => {
				onFocusOutExternal?.(event);
				card.blur(event);
			}}
		>
			{@render children?.({ payload: card.item?.payload as Payload })}
		</div>
	</Portal>
{/if}

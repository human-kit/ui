<script lang="ts" module>
	// The attributes that the panel renders itself. A prop of the same name replaces one (`role`,
	// or `aria-modal={undefined}` to leave it out), as the spread of the panel did: see `attr`.
	// `data-top-layer` marks the panel as a surface above any modal under it, whatever its role:
	// `ariaHideOutside` must not make it inert (ComboBox and Select set `role="presentation"`).
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'role',
		'data-top-layer',
		'aria-modal',
		'aria-hidden',
		'inert',
		'data-state',
		'data-entering',
		'data-exiting',
		'data-starting-style',
		'data-ending-style',
		'data-placement'
	]);
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { onDestroy } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { attachActions } from '../../primitives/attach-actions.svelte.js';
	import { setSelectionHost } from '../../primitives/selection-host.js';
	import { stopRest, syncRest, type RestOwner } from '../../primitives/rest-props.svelte.js';
	import { floating, type ExtendedPlacement } from '../../primitives/floating.js';
	import type { FocusTrapOptions } from '../../primitives/focus-trap.js';
	import { allowScrollWithin } from '../../primitives/scroll-lock.js';
	import {
		clickOutside,
		isInExemptElement,
		TOP_LAYER_SELECTOR
	} from '../../primitives/click-outside.js';
	// The modal behaviors come with `Popover.Content` (see `./modal.ts`).
	import { modalActions } from './modal.js';
	import { restingRectOf } from '../../internal/resting-rect.js';
	import { releaseFocusedDescendant } from '../../primitives/release-focused-descendant.js';
	import { keepsPage } from '../../primitives/page-release.js';
	import { createPresence } from '../../primitives/presence.svelte.js';
	import { trackLeavingLayer } from '../../primitives/leaving-layer.js';
	import { Portal } from '../../portal/index.js';
	import {
		getPopoverContext,
		takeOutsidePressConsumption,
		type PopoverOpenChangeDetails,
		type PopoverCloseReason
	} from '../root/context.js';
	import { pushPopoverLayer, removePopoverLayer, isTopmostPopover } from '../root/popover-stack.js';
	import { getFloatingLayerZIndex, layerStyle, ownsKeys } from '../../primitives/layer-stack.js';
	import {
		addTriggerBlurCleanup,
		applyTriggerCloseFocusState,
		clearTriggerFocusState,
		focusFellToBody
	} from '../root/focus-state.js';
	import { getInteractionModality } from '../../primitives/input-modality.js';
	import { isDismissKey } from '../../internal/composition.js';

	/**
	 * Popover.Content - The floating content panel.
	 * Can be used inside Popover.Root (reads context) or standalone (props required).
	 */
	type PopoverContentProps = {
		/**
		 * The distance from the anchor element, on the main axis.
		 * @default 4
		 */
		offset?: number;
		/**
		 * The position against the anchor element.
		 * @default 'bottom'
		 */
		placement?: ExtendedPlacement;
		/**
		 * Moves the panel to the opposite side when the space is not sufficient.
		 * @default true
		 */
		shouldFlip?: boolean;
		/**
		 * The element that gives the limits of the position.
		 * @default null
		 */
		boundaryElement?: Element | null;
		/** The content of the popover. */
		children?: Snippet;
		/**
		 * The CSS class names of the popover container.
		 * @default ''
		 */
		class?: string;
		/**
		 * Makes the popover non-modal. The user can then operate the page, the focus does not stay in
		 * the panel, and the page scrolls.
		 * @default false
		 */
		nonModal?: boolean;
		/**
		 * Closes the popover when the user clicks outside it.
		 * @default true
		 */
		shouldCloseOnInteractOutside?: boolean;
		/**
		 * Closes the popover when the user pushes the `Escape` key.
		 * @default true
		 */
		shouldCloseOnEscape?: boolean;
		/**
		 * Closes the popover when the focus goes out of it. The default is true for a non-modal popover.
		 */
		shouldCloseOnBlur?: boolean;
		/** The element, or the selector of the element, that gets the focus first in the modal mode. */
		initialFocus?: FocusTrapOptions['initialFocus'];
		/**
		 * Positions the panel against the trigger, in a portal. Set `false` to render the panel in
		 * place, for example as a bottom sheet in a `Drawer.Content`. Then the panel has no position
		 * style and no portal. It does not hold the focus, stop the scroll or hide the page: the overlay
		 * around it does that. A press in that overlay does not close the popover. When the popover and
		 * the `Dialog` or `Drawer` around it close together, the panel stays until that layer has left.
		 * @default true
		 */
		positioning?: boolean;
		// Standalone mode props (used when not inside Popover.Root)
		/** The open state, when you use the part alone. */
		open?: boolean;
		/**
		 * The element that the panel is positioned against. The default is the trigger. Use it when the
		 * panel must hang from a larger element, for example the whole field.
		 */
		anchorRef?: HTMLElement | null;
		/** The reference to the trigger element, when you use the part alone. */
		triggerRef?: HTMLElement | null;
		/** The component calls it when the open state changes, when you use the part alone. */
		onOpenChange?: (open: boolean, details: PopoverOpenChangeDetails) => void;
	} & Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'>;

	let {
		offset,
		placement,
		shouldFlip,
		boundaryElement,
		children,
		class: className,
		style,
		nonModal,
		shouldCloseOnInteractOutside,
		shouldCloseOnEscape,
		shouldCloseOnBlur,
		initialFocus,
		positioning = true,
		// Standalone mode props
		open: openProp,
		triggerRef: triggerRefProp = null,
		anchorRef = null,
		onOpenChange: onOpenChangeProp,
		...restProps
	}: PopoverContentProps = $props();

	const ctx = getPopoverContext();

	// A list in this overlay closes the overlay's own flow, not a menu around it.
	setSelectionHost(null);

	// Support both context mode (inside Root) and standalone mode (props)
	const isStandalone = ctx === undefined;
	const triggerRef = $derived(isStandalone ? triggerRefProp : ctx!.triggerRef);
	const isOpen = $derived(isStandalone ? (openProp ?? false) : ctx!.isOpen);
	const isModal = $derived(!nonModal);
	// A panel in place is part of the overlay around it, which holds the focus for both.
	const holdsFocus = $derived(isModal && positioning);
	const shouldCloseOnBlurResolved = $derived(shouldCloseOnBlur ?? nonModal);
	const closesOnInteractOutside = $derived(shouldCloseOnInteractOutside ?? true);
	const consumesPress = takeOutsidePressConsumption();

	let popoverRef: HTMLElement | undefined = $state();

	// The props of the consumer go to the panel by hand instead of with a spread (see
	// `syncRest`).
	const rest: RestOwner = { rest: null };

	// The value of an attribute of the panel: the prop of the same name when there is one.
	function attr<T>(name: string, value: T): T {
		return name in restProps ? ((restProps as Record<string, unknown>)[name] as T) : value;
	}
	$effect(() => {
		if (popoverRef) syncRest(rest, popoverRef, restProps, OWN_PROPS);
	});

	// The setter of `bind:this`: a panel that goes away takes what was applied with it.
	function bindPanel(node: HTMLElement | undefined) {
		popoverRef = node ?? undefined;
		if (!node) stopRest(rest);
	}
	let cleanupStandaloneTriggerBlurListener: (() => void) | undefined;
	let pendingStandaloneTriggerCloseFocusFrame: number | undefined;
	let trackedStandaloneTrigger: HTMLElement | null = null;
	let resolvedPlacement = $state<'top' | 'right' | 'bottom' | 'left'>('bottom');
	let previousOpen = $state(false);
	let closeHandledInternally = false;
	let layerId: symbol | null = null;
	// Resolved when the popover opens so it stacks above whatever dialog (if any) it
	// was opened inside — a fixed z-index renders behind nested dialogs.
	let zIndex = $state(getFloatingLayerZIndex());
	const panelStyle = $derived(positioning ? layerStyle(zIndex, style) : (style ?? undefined));

	function removeLayer() {
		if (layerId === null) return;
		removePopoverLayer(layerId);
		layerId = null;
	}

	function isTopmost() {
		return layerId !== null && isTopmostPopover(layerId);
	}

	/** The overlay that holds a panel rendered in place, such as a drawer. */
	function getEnclosingLayer(): HTMLElement | null {
		if (positioning || !popoverRef?.parentElement) return null;
		return popoverRef.parentElement.closest<HTMLElement>(TOP_LAYER_SELECTOR);
	}

	function resolvePlacementSide(value: string) {
		const side = value.split(/[-\s]/)[0];
		return side === 'top' || side === 'right' || side === 'left' ? side : 'bottom';
	}

	function clearPendingStandaloneTriggerCloseFocus() {
		if (pendingStandaloneTriggerCloseFocusFrame === undefined) return;
		cancelAnimationFrame(pendingStandaloneTriggerCloseFocusFrame);
		pendingStandaloneTriggerCloseFocusFrame = undefined;
	}

	function clearStandaloneTriggerTracking() {
		clearPendingStandaloneTriggerCloseFocus();
		cleanupStandaloneTriggerBlurListener?.();
		cleanupStandaloneTriggerBlurListener = undefined;
	}

	function applyStandaloneTriggerCloseState(
		trigger: HTMLElement,
		reason: PopoverCloseReason,
		event?: Event
	) {
		clearStandaloneTriggerTracking();
		pendingStandaloneTriggerCloseFocusFrame = requestAnimationFrame(() => {
			pendingStandaloneTriggerCloseFocusFrame = undefined;
			if (!trigger.isConnected) return;
			applyTriggerCloseFocusState(trigger, reason, event);

			const cleanupTriggerBlur = addTriggerBlurCleanup(trigger, true);
			const handleDocumentFocusIn = (focusEvent: FocusEvent) => {
				const target = focusEvent.target;
				if (target === trigger) return;
				if (target instanceof Node && trigger.contains(target)) return;
				clearTriggerFocusState(trigger);
				document.removeEventListener('focusin', handleDocumentFocusIn);
			};

			document.addEventListener('focusin', handleDocumentFocusIn);
			cleanupStandaloneTriggerBlurListener = () => {
				cleanupTriggerBlur();
				document.removeEventListener('focusin', handleDocumentFocusIn);
			};
		});
	}

	function close(reason: PopoverCloseReason = 'imperative-action', event?: Event) {
		if (isStandalone) {
			let canceled = false;
			const details: PopoverOpenChangeDetails = {
				reason,
				event,
				cancel: () => {
					canceled = true;
				},
				get isCanceled() {
					return canceled;
				}
			};

			// Notify (and allow cancel) BEFORE blurring the focused descendant —
			// a refused close must leave the user's focus untouched.
			onOpenChangeProp?.(false, details);
			if (details.isCanceled || isOpen) return;
			closeHandledInternally = true;
			releaseFocusedDescendant(popoverRef, triggerRef);
			if (triggerRefProp) {
				applyStandaloneTriggerCloseState(triggerRefProp, reason, event);
			}
		} else {
			ctx!.close(reason, event);
			// The Root's onOpenChange may have canceled the close (or a controlled
			// parent may have kept it open) — only release focus once it actually closed.
			if (ctx!.isOpen) return;
			closeHandledInternally = true;
			releaseFocusedDescendant(popoverRef, triggerRef);
		}
	}

	function handleKeydown(event: KeyboardEvent) {
		// Another layer (or a widget like a range-selection calendar) already consumed
		// this Escape — a single keypress must dismiss at most one thing.
		if (event.defaultPrevented) return;
		if (isDismissKey(event) && isOpen && (shouldCloseOnEscape ?? true)) {
			// Only the topmost layer dismisses, so a nested popover (e.g. a
			// calendar inside a filter popover) closes without its ancestors.
			if (!ownsKeys(layerId)) return;
			event.preventDefault();
			close('escape-key', event);
		}
	}

	// Back on Android is the `Escape` of a phone, thus it follows the same rule and reason.
	function closeOnRequest(event: Event) {
		if (shouldCloseOnEscape ?? true) close('escape-key', event);
	}

	function handleDocumentFocusIn(event: FocusEvent) {
		if (!shouldCloseOnBlurResolved || !isOpen || !isTopmost()) return;

		const target = event.target as Node;

		const focusInPopover = popoverRef?.contains(target) || target === popoverRef;
		const focusInTrigger = triggerRef?.contains(target) || target === triggerRef;

		if (!focusInPopover && !focusInTrigger && !isInExemptElement(target)) {
			close('focus-out', event);
		}
	}

	/**
	 * When the on-screen keyboard comes up, the browser scrolls the page to bring the focused field
	 * into view. That scroll is not the user's, so it must not dismiss a panel that was opened by
	 * a tap on that field. The keyboard shows itself with a resize of the visual viewport.
	 */
	const KEYBOARD_SETTLE_MS = 1000;
	let viewportResizedAt = Number.NEGATIVE_INFINITY;

	function handleViewportResize() {
		viewportResizedAt = performance.now();
	}

	/** The place of the trigger on the screen at the open, or after the last scroll of the keyboard. */
	let restingPlace: { x: number; y: number } | undefined;

	function triggerPlace() {
		const rect = triggerRef ? restingRectOf(triggerRef) : undefined;
		// A page with a zoom can move only the visual viewport.
		const viewport = window.visualViewport;
		return (
			rect && {
				x: rect.left - (viewport?.offsetLeft ?? 0),
				y: rect.top - (viewport?.offsetTop ?? 0)
			}
		);
	}

	/**
	 * When content above changes its height, the browser scrolls to keep the page in its place. The
	 * trigger does not move then, and the user did not scroll. A fixed or sticky trigger never moves,
	 * thus its place says nothing.
	 */
	function keepsPlace(scroller: Node) {
		const place = triggerPlace();
		if (!place || !restingPlace) return false;
		if (Math.abs(place.x - restingPlace.x) > 1 || Math.abs(place.y - restingPlace.y) > 1) {
			return false;
		}
		for (let node = triggerRef; node && node !== scroller; node = node.parentElement) {
			if (/fixed|sticky/.test(getComputedStyle(node).position)) return false;
		}
		return true;
	}

	function handleScroll(event: Event) {
		if (!nonModal || !isOpen || !closesOnInteractOutside || !isTopmost()) return;
		if (performance.now() - viewportResizedAt < KEYBOARD_SETTLE_MS) {
			restingPlace = triggerPlace();
			return;
		}

		// Check if scroll is inside the popover or trigger
		const target = event.target as Node;
		const isInsidePopover = popoverRef?.contains(target) || target === popoverRef;
		const isInsideTrigger = triggerRef?.contains(target) || target === triggerRef;

		// Only a scroll that moves the trigger closes the popover: the page, or a scroller that
		// holds the trigger. A scroller elsewhere (a log that fills, a sidebar) does not move it.
		const movesTrigger =
			!triggerRef || target === document || (target instanceof Node && target.contains(triggerRef));
		if (!isInsidePopover && !isInsideTrigger && movesTrigger && !keepsPlace(target)) {
			close('scroll', event);
		}
	}

	$effect(() => {
		if (!isStandalone) {
			if (trackedStandaloneTrigger) {
				clearTriggerFocusState(trackedStandaloneTrigger);
			}
			trackedStandaloneTrigger = null;
			clearStandaloneTriggerTracking();
			return;
		}

		if (trackedStandaloneTrigger && trackedStandaloneTrigger !== triggerRefProp) {
			clearTriggerFocusState(trackedStandaloneTrigger);
			clearStandaloneTriggerTracking();
		}

		trackedStandaloneTrigger = triggerRefProp;
	});

	// Document listeners are only useful while the popover is open — register them per open
	// cycle instead of for the component's whole life. Order relative to other layers doesn't
	// matter: every handler arbitrates via the layer stack (`isTopmost`).
	$effect(() => {
		if (!isOpen) return;
		document.addEventListener('keydown', handleKeydown);
		document.addEventListener('focusin', handleDocumentFocusIn);
		document.addEventListener('scroll', handleScroll, true);
		const viewport = window.visualViewport;
		viewportResizedAt = Number.NEGATIVE_INFINITY;
		restingPlace = triggerPlace();
		viewport?.addEventListener('resize', handleViewportResize);
		return () => {
			viewport?.removeEventListener('resize', handleViewportResize);
			document.removeEventListener('keydown', handleKeydown);
			document.removeEventListener('focusin', handleDocumentFocusIn);
			document.removeEventListener('scroll', handleScroll, true);
		};
	});

	onDestroy(() => {
		if (!browser) return;
		if (trackedStandaloneTrigger) {
			clearTriggerFocusState(trackedStandaloneTrigger);
		}
		removeLayer();
		clearStandaloneTriggerTracking();
	});

	$effect(() => {
		const wasOpen = previousOpen;
		previousOpen = isOpen;

		if (isOpen) {
			closeHandledInternally = false;
			return;
		}

		if (!wasOpen) {
			closeHandledInternally = false;
			return;
		}

		if (closeHandledInternally) {
			closeHandledInternally = false;
			return;
		}

		// A close from outside the popover (the parent writes `false` to `open`) returns the focus to
		// the trigger as `Escape` does, when the focus was still in the panel. A focus that the user
		// gave to a different element stays there.
		const active = document.activeElement;
		const focusInPanel =
			(!!popoverRef && !!active && popoverRef.contains(active)) || (isModal && focusFellToBody());
		releaseFocusedDescendant(popoverRef, triggerRef);
		if (!focusInPanel) return;
		// The last input gives the modality, thus the trigger shows a focus ring only after a key.
		const modality = getInteractionModality();
		const closeEvent =
			modality === 'keyboard'
				? new KeyboardEvent('keydown')
				: modality === 'pointer'
					? new PointerEvent('pointerup')
					: undefined;
		if (isStandalone) {
			if (triggerRefProp) {
				applyStandaloneTriggerCloseState(triggerRefProp, 'imperative-action', closeEvent);
			}
		} else if (triggerRef) {
			const trigger = triggerRef;
			requestAnimationFrame(() => {
				if (trigger.isConnected) {
					applyTriggerCloseFocusState(trigger, 'imperative-action', closeEvent);
				}
			});
		}
	});

	// A panel in place is part of the dialog or the drawer around it: without this it goes at once
	// when both close, and that layer shrinks while it leaves.
	const isLayerLeaving = trackLeavingLayer();

	// Presence: mounted through the exit animation, phases timed from the panel's own CSS motion.
	// The layer is pushed (and the z-index resolved above the topmost dialog) as soon as the
	// popover opens, and popped as soon as it starts closing — while the exit still plays.
	const presence = createPresence(
		() => isOpen,
		() => popoverRef,
		{
			onOpen: () => {
				if (layerId === null) {
					layerId = pushPopoverLayer(() => closeOnRequest);
					// Capture the dialog depth at open time so the panel clears the topmost dialog.
					zIndex = getFloatingLayerZIndex();
				}
			},
			onClose: () => {
				removeLayer();
			},
			isHeld: () => !positioning && isLayerLeaving()
		}
	);

	// `browser` is a constant of the build, read here so that a bundler drops the server copy.
	const panel = browser ? panelClient : panelServer;
</script>

{#if presence.isMounted}
	{#if positioning}
		<Portal>
			{@render panel()}
		</Portal>
	{:else}
		{@render panel()}
	{/if}
{/if}

{#snippet panelClient()}
	<div
		bind:this={() => popoverRef, bindPanel}
		class={className}
		role={attr('role', 'dialog')}
		data-top-layer={attr('data-top-layer', '')}
		aria-modal={attr('aria-modal', isOpen ? holdsFocus : undefined)}
		aria-hidden={attr('aria-hidden', isOpen || keepsPage(popoverRef) ? undefined : 'true')}
		inert={attr('inert', !isOpen && !keepsPage(popoverRef))}
		data-state={attr('data-state', isOpen ? 'open' : 'closed')}
		data-entering={attr('data-entering', presence.isEntering || undefined)}
		data-exiting={attr('data-exiting', presence.isExiting || undefined)}
		data-starting-style={attr('data-starting-style', presence.isStarting || undefined)}
		data-ending-style={attr('data-ending-style', presence.isExiting || undefined)}
		data-placement={attr('data-placement', positioning ? resolvedPlacement : undefined)}
		{@attach attachActions((use) => {
			use(floating, () => ({
				// Without an anchor the action computes nothing and writes no style.
				anchor: positioning ? (anchorRef ?? triggerRef) : null,
				offset: offset ?? 4,
				placement,
				shouldFlip,
				boundaryElement,
				style: positioning ? panelStyle : undefined,
				onPositionUpdate: (_, __, finalPlacement) => {
					resolvedPlacement = resolvePlacementSide(finalPlacement);
				}
			}));
			use(clickOutside, () => ({
				handler: (event) => {
					if (!isTopmost()) return false;
					// No preventDefault: the outside press must keep its native behavior
					// (focusing the clicked element, placing the caret, starting a text
					// selection) — suppressing it left the first click on an outside
					// input closing the popover without ever focusing the input.
					// `clickOutside` takes only the `click` of the press.
					if (closesOnInteractOutside) close('outside-press', event);
					if (!isOpen) return;
					// The panel stays. The page of a modal one is inert, and the press would take the
					// focus to the body.
					if (holdsFocus) event.preventDefault();
					return false;
				},
				enabled: isOpen,
				ignore: [triggerRef, getEnclosingLayer()],
				// A non-modal popover lets the user operate the page, thus its press goes through.
				// A select list closes like a native select and takes the press all the same.
				consumePress: isModal || consumesPress
			}));
			use(modalActions.focusTrap, () => ({
				enabled: isOpen && holdsFocus,
				restoreFocus: false,
				initialFocus
			}));
			use(modalActions.scrollLock, () => (isOpen || presence.isExiting) && holdsFocus);
			use(allowScrollWithin, () => isOpen && !isModal && positioning);
			use(modalActions.ariaHideOutside, () => isOpen && holdsFocus);
		})}
		style={panelStyle}
	>
		{@render children?.()}
	</div>
{/snippet}

{#snippet panelServer()}
	<div
		class={className}
		role="dialog"
		data-top-layer=""
		aria-modal={isOpen ? holdsFocus : undefined}
		aria-hidden={isOpen ? undefined : 'true'}
		inert={!isOpen}
		data-state={isOpen ? 'open' : 'closed'}
		data-entering={presence.isEntering || undefined}
		data-exiting={presence.isExiting || undefined}
		data-starting-style={presence.isStarting || undefined}
		data-ending-style={presence.isExiting || undefined}
		data-placement={positioning ? resolvedPlacement : undefined}
		style={panelStyle}
		{...restProps}
	>
		{@render children?.()}
	</div>
{/snippet}

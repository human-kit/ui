<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { shouldShowFocusVisible } from '../../primitives/input-modality.js';
	import { createLongPress, type LongPressTracker } from '../../primitives/long-press.js';
	import type { TooltipRootProps } from '../types.js';
	import {
		getTooltipProviderContext,
		setTooltipContext,
		type TooltipChangeReason,
		type TooltipCloseReason,
		type TooltipContext,
		type TooltipOpenChangeDetails,
		type TooltipOpenReason
	} from './context.js';
	import {
		DEFAULT_TOOLTIP_CLOSE_DELAY,
		DEFAULT_TOOLTIP_DELAY,
		DEFAULT_TOOLTIP_SKIP_DELAY,
		registerOpenTooltip,
		shouldSkipDelay,
		unregisterOpenTooltip
	} from './tooltip-group.js';
	import { buildSafePolygon, isPointInPolygon, type Point, type Side } from './safe-polygon.js';
	import { observeTrigger } from './trigger-events.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';
	import { isDismissKey } from '../../internal/composition.js';

	/**
	 * Tooltip.Root — the open state, the delays, and the interaction with the trigger.
	 *
	 * The interaction lives here and not in `Tooltip.Trigger`, thus any element can be the trigger
	 * through `triggerRef`. It opens after a delay on a pointer that is not a touch, at once on a
	 * keyboard focus, and never on a focus that a script gave. It closes when the pointer leaves
	 * the trigger and the content, on a blur, on Escape, and on a press on the trigger: a press
	 * does something, and the tooltip must get out of the way.
	 */
	const generatedId = $props.id();

	let {
		id: idProp,
		open: openProp = $bindable(),
		// No defaults (but where noted): a default makes Svelte wrap the prop in a signal of its own.
		defaultOpen,
		controlledOpen,
		onOpenChange,
		delay,
		closeDelay,
		disabled,
		openOnLongPress: openOnLongPressProp,
		triggerRef = $bindable(),
		children,
		context = $bindable(),
		...rest
	}: TooltipRootProps = $props();

	const keptOpen = keptProp(
		() => [rest.valueOf(), rest],
		'open',
		() => openProp,
		(next) => (openProp = next)
	);

	// Kept here too: without a binding, Svelte drops a value written to a prop when the props change.
	let ownTrigger = $state.raw<HTMLElement | null>(null);
	const currentTrigger = $derived(triggerRef === undefined ? ownTrigger : triggerRef);

	const provider = getTooltipProviderContext();
	const instanceId = untrack(() => idProp) ?? generatedId;
	const contentId = `tooltip-${instanceId}`;

	let isOpenInternal = $state(untrack(() => defaultOpen ?? false));
	let isInstant = $state(false);
	let contentRef: HTMLElement | null = $state(null);
	let arrowRef: HTMLElement | null = $state(null);
	// Whether `Tooltip.Trigger` set the trigger. It then renders the attributes of the trigger
	// itself; for an element the consumer gave, the root writes them.
	let triggerFromPart = false;
	// The element of the last `Tooltip.Trigger`. Not state: a teardown reads state as it was before.
	let partElement: Element | null = null;

	// `open` wins whenever it is supplied — that covers both `bind:open` and a plain
	// `open={...}` — and the internal state only carries the fully uncontrolled case.
	const isOpen = $derived(
		controlledOpen ? Boolean(keptOpen.value) : (keptOpen.value ?? isOpenInternal)
	);
	// Read in the handlers only: functions, where a derived each cost three per tooltip.
	const resolvedDelay = () => delay ?? provider?.delay ?? DEFAULT_TOOLTIP_DELAY;
	const resolvedCloseDelay = () =>
		closeDelay ?? provider?.closeDelay ?? DEFAULT_TOOLTIP_CLOSE_DELAY;
	const resolvedSkipDelay = () => provider?.skipDelay ?? DEFAULT_TOOLTIP_SKIP_DELAY;
	const openOnLongPress = () => openOnLongPressProp ?? true;

	// --- Open state ---------------------------------------------------------------------------

	function setOpenWithDetails(
		value: boolean,
		incoming: { reason: TooltipChangeReason; event?: Event }
	) {
		let canceled = false;
		const details: TooltipOpenChangeDetails = {
			reason: incoming.reason,
			event: incoming.event,
			cancel: () => {
				canceled = true;
			},
			get isCanceled() {
				return canceled;
			}
		};

		onOpenChange?.(value, details);
		if (details.isCanceled) return;
		// Fully controlled: the parent owns the state and sends the value back down, or not.
		if (controlledOpen) return;

		isOpenInternal = value;
		keptOpen.value = value;
	}

	let openTimer: ReturnType<typeof setTimeout> | null = null;
	let closeTimer: ReturnType<typeof setTimeout> | null = null;

	function clearTimers() {
		if (openTimer !== null) {
			clearTimeout(openTimer);
			openTimer = null;
		}
		if (closeTimer !== null) {
			clearTimeout(closeTimer);
			closeTimer = null;
		}
	}

	function openTooltip(
		reason: TooltipOpenReason = 'imperative-action',
		event?: Event,
		// The keyboard moves through a row faster than a fade.
		instant = reason === 'focus'
	) {
		clearTimers();
		if (disabled || isOpen) return;
		isInstant = instant;
		setOpenWithDetails(true, { reason, event });
	}

	function closeTooltip(reason: TooltipCloseReason = 'imperative-action', event?: Event) {
		clearTimers();
		if (!isOpen) return;
		// The pointer goes out of the row, or the next tooltip takes the motion away (`hurry`).
		if (reason === 'hover-out') isInstant = false;
		setOpenWithDetails(false, { reason, event });
	}

	// The first tooltip of a row waits; the next ones open at once while the user reads along.
	function scheduleOpen(reason: TooltipOpenReason, event: Event) {
		clearTimers();
		if (disabled || isOpen) return;
		const skipsDelay = shouldSkipDelay(resolvedSkipDelay());
		const wait = skipsDelay ? 0 : resolvedDelay();
		if (wait <= 0) {
			openTooltip(reason, event, skipsDelay);
			return;
		}
		openTimer = setTimeout(() => {
			openTimer = null;
			openTooltip(reason, event);
		}, wait);
	}

	// The pointer gets `closeDelay` to cross from the trigger to the content: a tooltip the
	// pointer cannot reach is one the user cannot read to the end.
	function scheduleClose(reason: TooltipCloseReason, event: Event) {
		clearTimers();
		if (!isOpen) return;
		const wait = resolvedCloseDelay();
		if (wait <= 0) {
			closeTooltip(reason, event);
			return;
		}
		closeTimer = setTimeout(() => {
			closeTimer = null;
			if (pointerOnContent) return;
			closeTooltip(reason, event);
		}, wait);
	}

	// What an open tooltip needs, in one effect that does nothing while the tooltip is closed. A
	// closed tooltip, as nearly all of them are, paid four effects for it.
	//
	// One tooltip at most is open, whatever opened it: also a `bind:open` from the parent. A tooltip
	// that turns disabled closes: a closed one has nothing to do there. Escape and, after a long
	// press, a press elsewhere close it from the document.
	const groupEntry = {
		close: (reason: 'other-tooltip') => closeTooltip(reason),
		hurry: () => (isInstant = true)
	};
	$effect(() => {
		if (!isOpen) return;
		if (disabled) {
			untrack(() => closeTooltip('imperative-action'));
			return;
		}
		const longPressClose = openOnLongPress();
		untrack(() => registerOpenTooltip(groupEntry, isInstant));
		document.addEventListener('keydown', handleDocumentKeyDown, true);
		if (longPressClose) document.addEventListener('pointerdown', handleDocumentPointerDown, true);
		return () => {
			unregisterOpenTooltip(groupEntry);
			document.removeEventListener('keydown', handleDocumentKeyDown, true);
			if (longPressClose) {
				document.removeEventListener('pointerdown', handleDocumentPointerDown, true);
			}
			// The panel may go with the pointer still on it, and no `pointerleave` follows.
			pointerOnContent = false;
		};
	});

	// --- Trigger interaction ------------------------------------------------------------------

	let pointerOnContent = false;
	// A press on the trigger closes the tooltip, and it stays closed until the pointer leaves:
	// the user is working with the control, not reading about it.
	let pressSuppressed = false;
	// A tooltip that a keyboard focus opened stays open while the focus is there, also when
	// the pointer leaves.
	let keyboardFocused = false;

	function handleTriggerPointerEnter(event: PointerEvent) {
		// A touch has no hover: the finger lands and presses.
		if (event.pointerType === 'touch') return;
		stopGapTracking();
		if (pressSuppressed) return;
		scheduleOpen('hover', event);
	}

	function handleTriggerPointerLeave(event: PointerEvent) {
		if (event.pointerType === 'touch') return;
		pressSuppressed = false;
		if (openTimer !== null) {
			clearTimeout(openTimer);
			openTimer = null;
		}
		if (keyboardFocused) return;
		if (isOpen && startGapTracking(event)) return;
		scheduleClose('hover-out', event);
	}

	// --- The gap between the trigger and the content ------------------------------------------

	// The pointer that leaves the trigger toward the content crosses a gap where it is on
	// neither. While it moves inside the triangle from the exit point to the near edge of the
	// content, the tooltip waits for it. Outside the triangle, or still for too long, it closes.
	const GAP_STALL_MS = 300;
	let gapPolygon: Point[] | null = null;
	let gapStallTimer: ReturnType<typeof setTimeout> | null = null;
	let gapLeaveEvent: Event | null = null;

	function readContentSide(): Side {
		const side = contentRef?.dataset.placement;
		return side === 'bottom' || side === 'left' || side === 'right' ? side : 'top';
	}

	function startGapTracking(event: PointerEvent): boolean {
		if (!contentRef || !currentTrigger) return false;
		const content = contentRef.getBoundingClientRect();
		const exit = { x: event.clientX, y: event.clientY };
		gapPolygon = buildSafePolygon(exit, content, readContentSide());
		gapLeaveEvent = event;
		document.addEventListener('pointermove', handleGapPointerMove);
		restartGapStall();
		return true;
	}

	function stopGapTracking() {
		if (!gapPolygon) return;
		gapPolygon = null;
		gapLeaveEvent = null;
		document.removeEventListener('pointermove', handleGapPointerMove);
		if (gapStallTimer !== null) {
			clearTimeout(gapStallTimer);
			gapStallTimer = null;
		}
	}

	function restartGapStall() {
		if (gapStallTimer !== null) clearTimeout(gapStallTimer);
		gapStallTimer = setTimeout(() => {
			gapStallTimer = null;
			const event = gapLeaveEvent;
			stopGapTracking();
			if (!pointerOnContent && event) scheduleClose('hover-out', event);
		}, GAP_STALL_MS);
	}

	function handleGapPointerMove(event: PointerEvent) {
		if (!gapPolygon) return;
		const point = { x: event.clientX, y: event.clientY };
		// What the pointer is on, as the browser hit-tests it, not the bounding box: the corner of a
		// rounded panel is inside its box but not on it, and no `pointerenter` comes from there to
		// take over — tracking stopped on it left the tooltip open for good.
		const target = event.target instanceof Node ? event.target : null;
		const onContent = target !== null && (contentRef?.contains(target) ?? false);
		const onTrigger = target !== null && (currentTrigger?.contains(target) ?? false);
		if (onContent || onTrigger) {
			// The `pointerenter` of the content or the trigger takes over from here.
			stopGapTracking();
			return;
		}
		if (isPointInPolygon(point, gapPolygon)) {
			restartGapStall();
			return;
		}
		stopGapTracking();
		scheduleClose('hover-out', event);
	}

	// --- Long press ---------------------------------------------------------------------------

	// A touch has no hover. A long press opens the tooltip, and it stays open until a press
	// somewhere else, a tap on the trigger, or Escape. The press itself closes nothing here: it
	// is the start of the gesture.
	function handleLongPress(_point: unknown, event: PointerEvent) {
		if (disabled) return;
		openedByTouch = true;
		openTooltip('hover', event);
	}

	let openedByTouch = false;

	function handleDocumentPointerDown(event: PointerEvent) {
		if (!openedByTouch || !isOpen) return;
		const target = event.target;
		if (
			target instanceof Node &&
			(currentTrigger?.contains(target) || contentRef?.contains(target))
		) {
			return;
		}
		openedByTouch = false;
		closeTooltip('hover-out', event);
	}

	// Made at the first touch press on the trigger: most tooltips never see one.
	let press: LongPressTracker | null = null;

	function handleTriggerPointerDown(event: PointerEvent) {
		if (event.pointerType !== 'mouse' && openOnLongPress()) {
			press ??= createLongPress({ onLongPress: handleLongPress });
			press.handlePointerDown(event);
			// A finger that lands on the trigger starts a long press when the tooltip is closed,
			// and closes an open one: the user is done with the description.
			if (!isOpen) return;
			openedByTouch = false;
			closeTooltip('trigger-press', event);
			return;
		}
		// A touch has no hover that ends, and the mouse can come next.
		pressSuppressed = event.pointerType !== 'touch';
		closeTooltip('trigger-press', event);
	}

	function handleTriggerFocus(event: FocusEvent, target: HTMLElement) {
		// A focus from the keyboard, or a restored one with the keyboard modality, opens at once.
		// A focus that a script gave for another reason, or a pointer press, does not.
		pendingBlur = null;
		if (!shouldShowFocusVisible(target)) return;
		keyboardFocused = true;
		openTooltip('focus', event);
	}

	// Set at the destroy, for the tasks that wait: they must not read the state or call back.
	let isDestroyed = false;

	// The element of a `blur` that did not close yet. A focus that comes back first cancels it.
	let pendingBlur: Node | null = null;

	function handleTriggerBlur(event: FocusEvent) {
		keyboardFocused = false;
		// Chromium also sends `blur` for a trigger that leaves the page. That is no focus-out:
		// another trigger can take its place. Only a moment later can the two be told apart.
		pendingBlur = event.composedPath()[0] as Node;
		queueMicrotask(() => {
			if (!isDestroyed && pendingBlur?.isConnected) closeTooltip('focus-out', event);
		});
	}

	function handleDocumentKeyDown(event: KeyboardEvent) {
		if (!isDismissKey(event) || !isOpen || event.defaultPrevented) return;
		// One Escape dismisses one thing. The tooltip is above everything, thus it goes first,
		// and the layers under it read `defaultPrevented` and stay. A tooltip that its parent keeps
		// open dismissed nothing.
		closeTooltip('escape-key', event);
		if (!isOpen) event.preventDefault();
	}

	function handleContentPointerEnter(event: PointerEvent) {
		// A closed panel is still in the DOM through its exit animation, and a pointer that lands
		// on it then is not reading it: counted, it would hold the next open forever, because the
		// panel leaves the DOM under the pointer and its `pointerleave` never comes.
		if (event.pointerType === 'touch' || !isOpen) return;
		pointerOnContent = true;
		stopGapTracking();
		if (closeTimer !== null) {
			clearTimeout(closeTimer);
			closeTimer = null;
		}
	}

	function handleContentPointerLeave(event: PointerEvent) {
		if (event.pointerType === 'touch') return;
		pointerOnContent = false;
		if (keyboardFocused) return;
		scheduleClose('hover-out', event);
	}

	// The events of the trigger come from the listeners that all the tooltips of the document
	// share, not from five listeners on each trigger.
	const triggerHandlers = {
		pointerEnter: handleTriggerPointerEnter,
		pointerLeave: handleTriggerPointerLeave,
		pointerDown: handleTriggerPointerDown,
		focus: handleTriggerFocus,
		blur: handleTriggerBlur
	};

	$effect(() => {
		const trigger = currentTrigger;
		if (!trigger) return;
		const stopObserving = observeTrigger(trigger, triggerHandlers);
		// An element the consumer gave gets the attributes written here; `Tooltip.Trigger` renders
		// its own. A nested effect, so that only such a trigger follows the open state.
		if (!triggerFromPart) $effect(() => syncTriggerAttributes(trigger));
		return () => {
			stopObserving();
			untrack(() => {
				press?.destroy();
				press = null;
				stopGapTracking();
				pointerOnContent = false;
				pressSuppressed = false;
				keyboardFocused = false;
				openedByTouch = false;
				clearTimers();
			});
			// When no trigger takes its place, there is nothing to describe. Later, because a swap
			// gives the new one in the same update, and the state must not change during it.
			queueMicrotask(() => {
				if (!isDestroyed && !currentTrigger) closeTooltip();
			});
		};
	});

	// The description points at the content only while the content is in the DOM.
	function syncTriggerAttributes(trigger: HTMLElement) {
		const previousDescribedBy = trigger.getAttribute('aria-describedby');
		if (isOpen) {
			const ids = previousDescribedBy ? previousDescribedBy.split(/\s+/) : [];
			if (!ids.includes(contentId)) ids.push(contentId);
			trigger.setAttribute('aria-describedby', ids.join(' '));
		}
		trigger.dataset.state = isOpen ? 'open' : 'closed';
		return () => {
			const ids = (trigger.getAttribute('aria-describedby') ?? '')
				.split(/\s+/)
				.filter((id) => id && id !== contentId);
			if (ids.length) trigger.setAttribute('aria-describedby', ids.join(' '));
			else trigger.removeAttribute('aria-describedby');
			delete trigger.dataset.state;
		};
	}

	onDestroy(() => {
		isDestroyed = true;
		if (!browser) return;
		clearTimers();
		stopGapTracking();
		press?.destroy();
	});

	const ctx: TooltipContext = {
		instanceId,
		contentId,
		get isOpen() {
			return isOpen;
		},
		get isInstant() {
			return isInstant;
		},
		get isDisabled() {
			return !!disabled;
		},
		get triggerRef() {
			return currentTrigger;
		},
		get arrowRef() {
			return arrowRef;
		},
		setTriggerRef(element, from) {
			// A new part can come before the old one goes, which then must not take it away.
			if (from && from !== partElement) return;
			partElement = element;
			triggerFromPart = element !== null;
			ownTrigger = triggerRef = element;
		},
		setContentRef(element) {
			contentRef = element;
		},
		setArrowRef(element) {
			arrowRef = element;
		},
		open: openTooltip,
		close: closeTooltip,
		handleContentPointerEnter,
		handleContentPointerLeave
	};

	setTooltipContext(ctx);
	context = ctx;
</script>

{@render children?.()}

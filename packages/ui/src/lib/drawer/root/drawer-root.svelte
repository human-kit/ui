<!--
	Generic over the handle's payload so `Drawer.Root handle={h}` accepts a
	`DrawerHandle<User>`. A fixed `DrawerHandle<unknown>` cannot: `open(payload?)`
	puts the type in a contravariant position, which makes the handle invariant.
-->
<script lang="ts" generics="Payload = unknown">
	import { tick, untrack, type Snippet } from 'svelte';
	import { setDrawerContext, type DrawerContext } from './context.js';
	import type {
		DrawerCloseReason,
		DrawerModal,
		DrawerSide,
		DrawerSnapPoint,
		DrawerStateHelpers
	} from './types.js';
	import type { DrawerHandle } from './handle.svelte.js';
	import { IdRegistry } from '../../primitives/register-at-setup.svelte.js';
	import { focusFellToBody } from '../../primitives/trigger-focus-state.js';
	import {
		getInteractionModality,
		resolveCloseInteractionModality
	} from '../../primitives/input-modality.js';
	import { focusWhenPageReturns } from '../../primitives/page-release.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';

	/**
	 * Drawer.Root — state container for the whole drawer.
	 * Renders no element of its own; it provides the context every other part reads.
	 */
	type DrawerRootProps = {
		/** The open state. By default it goes in the two directions: use `bind:open`. */
		open?: boolean;
		/** The open state at the start, for when you give no `open`. */
		defaultOpen?: boolean;
		/**
		 * Give your own code full control of the open state. The component stops to write back to
		 * `open`, and it reports only through `onOpenChange`. Thus the parent can refuse a change: the
		 * parent does not send the new value down. The default is off, because `bind:open` is the usual
		 * case and it needs the write-back.
		 */
		controlledOpen?: boolean;
		/** Callback when the open state changes. */
		onOpenChange?: (open: boolean) => void;
		/** The edge of the panel. */
		side?: DrawerSide;
		/** How the drawer holds the focus and stops the page scroll. Read `DrawerModal`. */
		modal?: DrawerModal;
		/** Lets a swipe toward the anchored edge dismiss the drawer. */
		dismissible?: boolean;
		/** Closes the drawer when the user pushes the `Escape` key. */
		shouldCloseOnEscape?: boolean;
		/** Closes the panel when the user presses outside it. */
		shouldCloseOnInteractOutside?: boolean;
		/**
		 * The rest positions of the panel. They can be in any sequence, because the component sorts
		 * them. `DrawerSnapPoint` gives the value forms that the prop accepts. Without this prop, the
		 * drawer is open or closed, and nothing between.
		 */
		snapPoints?: readonly DrawerSnapPoint[];
		/** The current snap point. By default it goes in the two directions: use `bind:snapPoint`. */
		snapPoint?: DrawerSnapPoint | null;
		/** The snap point at the start, for when you give no `snapPoint`. */
		defaultSnapPoint?: DrawerSnapPoint | null;
		/** The component calls it when the current snap point changes. */
		onSnapPointChange?: (snapPoint: DrawerSnapPoint | null, event?: Event) => void;
		/**
		 * Stops a fast flick at the next snap point. Use it when each step has a meaning, and a jump of
		 * two steps would confuse the user.
		 */
		snapToSequentialPoints?: boolean;
		/**
		 * Controls the drawer from a separate object, and not from the `open` prop. Thus a trigger can
		 * be at any position in the tree. Read `createDrawerHandle`.
		 */
		handle?: DrawerHandle<Payload>;
		/**
		 * The reference to the trigger element. Set it in your own code, or let Drawer.Trigger set it.
		 */
		triggerRef?: HTMLElement | null;
		/** The children snippet. It receives the state functions. */
		children?: Snippet<[DrawerStateHelpers<Payload>]>;
	};

	let {
		open: openProp = $bindable(),
		defaultOpen = false,
		controlledOpen = false,
		onOpenChange,
		side = 'bottom',
		modal = true,
		dismissible = true,
		shouldCloseOnEscape = true,
		shouldCloseOnInteractOutside = true,
		snapPoints,
		snapPoint: snapPointProp = $bindable(),
		defaultSnapPoint = null,
		onSnapPointChange,
		snapToSequentialPoints = false,
		handle,
		triggerRef = $bindable(),
		children,
		...rest
	}: DrawerRootProps = $props();

	const keptOpen = keptProp(
		() => [rest.valueOf(), rest],
		'open',
		() => openProp,
		(next) => (openProp = next)
	);
	const keptSnapPoint = keptProp(
		() => [rest.valueOf(), rest],
		'snapPoint',
		() => snapPointProp,
		(next) => (snapPointProp = next)
	);

	// Kept here too: without a binding, Svelte drops a value written to a prop when the props change.
	let ownTrigger = $state.raw<HTMLElement | null>(null);
	const currentTrigger = $derived(triggerRef === undefined ? ownTrigger : triggerRef);

	const generatedId = $props.id();
	const titleId = `${generatedId}-label`;

	// Function call so only the INITIAL value is captured, not a reactive read.
	let isOpenInternal = $state((() => defaultOpen)());

	let stackLevel = $state(0);
	let stackIndex = $state(0);
	let swipeProgress = $state(0);
	let swipeStrength = $state(1);
	let isSwiping = $state(false);
	let swipeOpenDistance = $state<number | null>(null);
	let panelExtent = $state(0);

	// Same shape as `open`: the prop wins when supplied, the internal state carries
	// the uncontrolled case. `controlledOpen` governs both, since a consumer driving
	// one of them from outside is almost always driving the other too.
	let snapPointInternal = $state<DrawerSnapPoint | null>((() => defaultSnapPoint)());
	const snapPoint = $derived(
		controlledOpen ? (keptSnapPoint.value ?? null) : (keptSnapPoint.value ?? snapPointInternal)
	);

	function setSnapPoint(point: DrawerSnapPoint | null, event?: Event) {
		onSnapPointChange?.(point, event);
		if (controlledOpen) return;
		snapPointInternal = point;
		keptSnapPoint.value = point;
	}

	// Label/description ids, in registration order. Arrays rather than a single id
	// because `aria-labelledby` takes a list, and a drawer may legitimately be
	// named by more than one element.
	const labels = new IdRegistry();
	const descriptions = new IdRegistry();

	// `open` wins whenever it is supplied — that covers both `bind:open` and a plain
	// `open={...}` — and the internal state only carries the fully uncontrolled case.
	// Controlled-ness is NOT inferred from `open` being defined: `bind:open={value}` and
	// `open={value}` are indistinguishable at runtime, so inferring it silently breaks
	// every `bind:open` seeded with `false`. It is opt-in via `controlledOpen` instead.
	/**
	 * Current open state, read straight from whichever source owns it.
	 *
	 * A plain function rather than only a `$derived` because `closeDrawer` has to
	 * re-read the state in the same tick it wrote it, to tell a rejected close from a
	 * real one. A derived read back inside the handler it was just invalidated from
	 * is exactly the case where the cached value bites.
	 */
	function readOpen(): boolean {
		// A handle outranks everything: its whole point is that the state lives outside
		// this component, where the scattered triggers can reach it.
		if (handle) return handle.isOpen;
		if (controlledOpen) return Boolean(keptOpen.value);
		return keptOpen.value ?? isOpenInternal;
	}

	const isOpen = $derived(readOpen());

	function setOpen(value: boolean) {
		onOpenChange?.(value);

		if (handle) {
			handle.setOpen(value);
			return;
		}

		// Fully controlled: the parent owns the state and reacts in `onOpenChange`,
		// flowing the value back down (or ignoring it to reject the change). Writing
		// `openProp` here would locally override the parent's prop.
		if (controlledOpen) return;

		isOpenInternal = value;
		keptOpen.value = value;
	}

	function openDrawer() {
		setOpen(true);
	}

	/**
	 * Returns focus to the trigger, retrying once the DOM has caught up.
	 *
	 * While a modal drawer is open, `ariaHideOutside` marks everything outside the
	 * panel `inert` — including the trigger — and `focus()` on an inert element is a
	 * no-op. The attribute is only lifted during the update this close kicks off, so
	 * the first attempt can silently land on `<body>`. The retry costs nothing when
	 * the first one worked, and is the difference between returning the keyboard user
	 * to where they were and dumping them at the top of the page.
	 */
	function restoreFocusTo(
		target: HTMLElement,
		modality: ReturnType<typeof resolveCloseInteractionModality>,
		reason: string = 'imperative-action'
	) {
		// The page stays where it is. The target can be off the screen: a shortcut opened the drawer,
		// or the app scrolled while it was open.
		const focus = () => focusWhenPageReturns(target, modality, { preventScroll: true });
		// An outside press moves the focus after this runs: the browser sends it to the
		// pressed element, and to the body when that element takes no focus — which is every
		// element outside a modal, since the page is inert. A restore made now is undone a
		// moment later, so it waits a frame and then fills the gap the press left.
		if (reason === 'outside-press') {
			requestAnimationFrame(() => {
				if (!target.isConnected || !focusFellToBody()) return;
				focus();
			});
			return;
		}
		// With no retry when it waits: it would take the focus from the code of the app that moved it.
		if (focus() || document.activeElement === target) return;

		void tick().then(() => {
			if (!target.isConnected || document.activeElement === target) return;
			focus();
		});
	}

	function closeDrawer(reason: DrawerCloseReason = 'imperative-action', event?: Event) {
		const wasOpen = readOpen();
		setOpen(false);
		// A controlled parent may have rejected the close (by not flowing `false`
		// back down) — don't steal focus while the drawer is still open.
		if (!wasOpen || readOpen()) return;
		closeFocusHandled = true;
		// With a handle, focus belongs to the trigger that actually opened it — not to
		// whichever one happened to register itself last.
		const restoreTarget = handle?.trigger ?? currentTrigger;
		if (restoreTarget) {
			restoreFocusTo(restoreTarget, resolveCloseInteractionModality(reason, event), reason);
		}
	}

	function toggle() {
		setOpen(!isOpen);
	}

	// The panel element, to tell whether the focus is still in the drawer when it closes.
	let contentElement: HTMLElement | null = null;
	// Set when `closeDrawer` already returned the focus for the close in progress.
	let closeFocusHandled = false;
	let previousOpen = untrack(() => isOpen);

	// A close that does not go through `closeDrawer` (the parent writes `false` to a bound `open`,
	// or a handle closes) returns the focus the same way. The focus moves only when it is still in
	// the panel or on the body: a focus that the user gave to a different element stays there.
	$effect(() => {
		const open = isOpen;
		untrack(() => {
			const closed = previousOpen && !open;
			previousOpen = open;
			if (!closed) return;
			if (closeFocusHandled) {
				closeFocusHandled = false;
				return;
			}
			const restoreTarget = handle?.trigger ?? currentTrigger;
			const active = document.activeElement;
			const focusInPanel = !!contentElement && !!active && contentElement.contains(active);
			if (restoreTarget && (focusInPanel || focusFellToBody())) {
				restoreFocusTo(restoreTarget, getInteractionModality());
			}
		});
	});

	const ctx: DrawerContext = {
		get isOpen() {
			return isOpen;
		},
		get side() {
			return side;
		},
		get modal() {
			return modal;
		},
		get dismissible() {
			return dismissible;
		},
		get shouldCloseOnEscape() {
			return shouldCloseOnEscape;
		},
		get shouldCloseOnInteractOutside() {
			return shouldCloseOnInteractOutside;
		},
		get triggerRef() {
			return handle?.trigger ?? currentTrigger;
		},
		get stackLevel() {
			return stackLevel;
		},
		get stackIndex() {
			return stackIndex;
		},
		setStackIndex(index: number) {
			stackIndex = index;
		},
		titleId,
		get labelledBy() {
			return labels.list;
		},
		get describedBy() {
			return descriptions.list;
		},
		get snapPoints() {
			return snapPoints;
		},
		get snapPoint() {
			return snapPoint;
		},
		get snapToSequentialPoints() {
			return snapToSequentialPoints;
		},
		setSnapPoint,
		get swipeProgress() {
			return swipeProgress;
		},
		get swipeStrength() {
			return swipeStrength;
		},
		set swipeStrength(strength: number) {
			swipeStrength = strength;
		},
		get isSwiping() {
			return isSwiping;
		},
		registerLabel: labels.register,
		registerDescription: descriptions.register,
		setSwipeState(progress: number, swiping: boolean) {
			swipeProgress = progress;
			isSwiping = swiping;
		},
		get swipeOpenDistance() {
			return swipeOpenDistance;
		},
		setSwipeOpenDistance(distance: number | null) {
			swipeOpenDistance = distance;
		},
		get panelExtent() {
			return panelExtent;
		},
		setPanelExtent(extent: number) {
			panelExtent = extent;
		},
		setTriggerRef(el: HTMLElement | null) {
			ownTrigger = triggerRef = el;
		},
		setContentElement(el: HTMLElement | null) {
			contentElement = el;
		},
		setStackLevel(level: number) {
			stackLevel = level;
		},
		open: openDrawer,
		close: closeDrawer,
		toggle,
		onOpenChange: setOpen
	};

	setDrawerContext(ctx);
</script>

<!--
	Zero-arg wrappers, NOT the internal functions: the snippet helpers are typed
	`() => void`, so a consumer writing `onclick={close}` would otherwise hand the
	MouseEvent to `closeDrawer` as its `reason`, degrading the close-focus modality.
-->
{@render children?.({
	close: () => closeDrawer('imperative-action'),
	open: () => openDrawer(),
	toggle: () => toggle(),
	isOpen,
	payload: handle?.payload
})}

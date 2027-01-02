/**
 * Click outside primitive.
 * Detects clicks outside of an element.
 */

export type ClickOutsideOptions = {
	/**
	 * Callback when clicking outside. Return `false` when the press did not dismiss anything, so
	 * that its `click` still reaches the element under the pointer.
	 */
	handler: (event: MouseEvent) => void | boolean;
	/** Whether the listener is enabled. */
	enabled?: boolean;
	/** Elements to ignore (clicks on these won't trigger). */
	ignore?: (HTMLElement | null)[];
	/**
	 * Whether the press that dismisses also loses its `click`, so it does not activate what is under
	 * the pointer. Set `false` for a surface that lets the user operate the page around it.
	 * @default true
	 */
	consumePress?: boolean;
};

// A press outside an overlay closes it on `mousedown`, but the `click` of the same press comes
// later and lands on what is under the pointer: a link under a menu navigated. On touch, the
// browser fires `mousedown` only after the finger lifts, so that `click` follows at once. The
// guard below takes the `click` of the dismissing press only, once. It ends at that `click`, one
// frame after the press ends or is cancelled, or at the next press, so a drag or a scroll leaves
// nothing behind.
// The distance between the start of the press and its `click`; further away, it is a drag.
const PRESS_SLOP_PX = 24;
let lastDown: PointerEvent | undefined;
// The event that dismissed, and the `pointerdown` of its press when there is one.
let guard: MouseEvent | null = null;
let guardDown: PointerEvent | undefined;

function onPress(event: Event) {
	const { type, pointerId, pointerType, clientX, clientY, detail } = event as PointerEvent;
	// A new press ends the guard of an earlier one, for example one whose `mouseup` got lost.
	if (type === 'pointerdown') {
		lastDown = event as PointerEvent;
		guard = null;
	}
	const pressed = guard;
	if (!pressed) return;
	if (type === 'click') {
		guard = null;
		// A `click` with `detail` 0 comes from the keyboard, not from a press. Some browsers give
		// the `click` of a touch a different pointer type: then only the position can tell.
		if (
			detail &&
			Math.hypot(clientX - pressed.clientX, clientY - pressed.clientY) <= PRESS_SLOP_PX &&
			(pointerType !== guardDown?.pointerType || pointerId === guardDown.pointerId)
		) {
			event.preventDefault();
			event.stopPropagation();
		}
	} else {
		// The end of the press (`pointerup`, `mouseup`) or its cancel. A cancelled press has no
		// `click`, and a new press clears the guard anyway, so one frame later is soon enough.
		requestAnimationFrame(() => {
			if (guard === pressed) guard = null;
		});
	}
}

// Installs the listeners once: the first call replaces the function with a no-op.
let trackPresses = () => {
	trackPresses = () => {};
	for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'mouseup', 'click']) {
		document.addEventListener(type, onPress, true);
	}
};

/**
 * Takes the `click` of the press that `event` starts or continues (a `pointerdown` or a
 * `mousedown`), so that a press that dismisses an overlay does not also activate what is under it.
 * A browser without pointer events gives only the `mousedown`: then the position alone tells.
 */
export function consumeDismissPress(event: MouseEvent) {
	trackPresses();
	// On touch the `mousedown` comes after the finger lifts, but well inside a second.
	guard = event;
	guardDown = lastDown && event.timeStamp - lastDown.timeStamp < 1000 ? lastDown : undefined;
}

/**
 * Selector matching every portalled dismissable surface the library renders
 * (dialog, popover, menu). Custom surfaces can opt in with `data-top-layer`.
 * Keeping this list in one place prevents the drift where menus were missing
 * from the check and a menu opened inside a popover dismissed the popover.
 * Shared with `aria-hide-outside`, which must not inert surfaces portalled
 * above an active modal.
 */
export const TOP_LAYER_SELECTOR =
	'[data-top-layer], [data-dialog-content], [role="dialog"], [data-menu-content], [role="menu"]';

/**
 * An element that a modal does not hide, without being a live region itself: a toast viewport,
 * whose toasts are announced by a live region beside it, but whose buttons must stay reachable
 * behind a modal. What is in it stays usable over any open layer, and closes none of them.
 */
export const HIDE_OUTSIDE_EXEMPT_ATTRIBUTE = 'data-hk-hide-outside-exempt';

/** Whether the target is in such an element: on a toast, not on the empty area around it. */
export function isInExemptElement(target: EventTarget | null | undefined): boolean {
	const exempt = target instanceof Element && target.closest(`[${HIDE_OUTSIDE_EXEMPT_ATTRIBUTE}]`);
	return !!exempt && exempt !== target;
}

/**
 * Check if a click landed on a "top layer" (dialog, popover, menu, etc.) stacked
 * *above* the reference node — i.e. a portal spawned from within it.
 *
 * Portaled overlays append to the document in mount order, so a layer that
 * follows `node` in document order opened after it (a nested popover/dialog) and
 * its clicks must not dismiss `node`. A layer that *precedes* `node` is an
 * enclosing ancestor overlay (e.g. the dialog this popover lives in) — and since
 * a modal layer marks everything outside itself `inert`, an outside click often
 * resolves to that ancestor. Treating it as "inside" would wrongly keep `node`
 * open, so those clicks must still dismiss, exactly like clicking the page.
 *
 * A toast is above every layer, wherever its viewport is in the document.
 */
export function isTargetInTopLayerAbove(node: Node, target: Node): boolean {
	if (isInExemptElement(target)) return true;
	const layer = target instanceof Element ? target.closest(TOP_LAYER_SELECTOR) : null;
	return !!layer && (node.compareDocumentPosition(layer) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

/**
 * Svelte action that detects clicks outside of an element.
 *
 * By default the `click` of the dismissing press is consumed (see `consumePress`).
 *
 * @example
 * ```svelte
 * <div use:clickOutside={{ handler: close, ignore: [triggerRef] }}>
 *   Popover content
 * </div>
 * ```
 */
export function clickOutside(node: HTMLElement, options: ClickOutsideOptions) {
	trackPresses();

	// The listener stays for the life of the node and reads the options at each press, thus an
	// update needs no listener change.
	function handleClick(event: MouseEvent) {
		const { handler, enabled = true, ignore, consumePress = true } = options;
		const target = event.target as Node;
		// The path and not the target: on the document, the target of a press in a shadow root is its
		// host, and the host is not in a trigger that is in that root.
		const path = event.composedPath();

		if (
			!enabled ||
			path.includes(node) ||
			ignore?.some((el) => el && path.includes(el)) ||
			// Don't trigger if clicking on a top-layer element stacked above this node
			// (a nested popover/dialog/menu). An enclosing ancestor overlay still dismisses.
			(isTargetInTopLayerAbove(node, target) &&
				// A panel that opened from a toast does close on a press on the toasts.
				!(isInExemptElement(target) && ignore?.some(isInExemptElement)))
		) {
			return;
		}

		if (handler(event) !== false && consumePress) consumeDismissPress(event);
	}

	document.addEventListener('mousedown', handleClick, true);

	return {
		update(newOptions: ClickOutsideOptions) {
			options = newOptions;
		},
		destroy() {
			document.removeEventListener('mousedown', handleClick, true);
		}
	};
}

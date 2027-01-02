/**
 * Focus trap primitive.
 * Traps keyboard focus within a container element.
 */

import { deepActiveElement } from '../internal/active-element.js';
import {
	HIDE_OUTSIDE_EXEMPT_ATTRIBUTE,
	isTargetInTopLayerAbove,
	TOP_LAYER_SELECTOR
} from './click-outside.js';
import { focusWithModality, getInteractionModality, returnFocusTo } from './input-modality.js';
import { waitForPage } from './page-release.js';

// The panel can be taller than its box and scroll inside. A focus that scrolls would open it at
// the place of its first control, which can be at the end of a long text. At the close, it would
// move the page to an element that the user scrolled away from.
const FOCUS_WITHOUT_SCROLL: FocusOptions = { preventScroll: true };

const FOCUSABLE_SELECTOR =
	'a[href],area[href],button,input,select,textarea,audio[controls],video[controls],iframe,' +
	'summary,[tabindex],[contenteditable]:not([contenteditable="false"])';

/**
 * Active traps in activation order. Only the topmost trap handles Tab: with
 * stacked overlays (dialog → nested dialog / modal popover) every trap used to
 * process the same document-level keydown, and an ancestor trap — whose content
 * the nested layer had marked `inert` — would preventDefault and try to focus
 * its own unfocusable content, leaving Tab dead inside the nested overlay.
 */
const activeTraps: Trap[] = [];

type Trap = {
	/** The element that had the focus at the activation, and gets it back. */
	previous: HTMLElement | null;
	/** The trap below, which `previous` is in. */
	parent: Trap | undefined;
	/** The trap closed, and the focus is not back yet. */
	owesFocus: boolean;
};

const trapsByNode = new WeakMap<Element, Trap>();

/** The trap of the closed panel around `element`, if it did not give the focus back yet. */
function owingTrapAround(element: Element | null): Trap | undefined {
	for (; element; element = element.parentElement) {
		const trap = trapsByNode.get(element);
		if (trap?.owesFocus) return trap;
	}
}

export type FocusTrapOptions = {
	enabled?: boolean;
	restoreFocus?: boolean;
	initialFocus?: HTMLElement | string | (() => HTMLElement | null | undefined);
	/** Gets the focus back when nothing had it: Safari does not focus a button on a press. */
	trigger?: HTMLElement | null;
};

function resolveEnabled(options: boolean | FocusTrapOptions): boolean {
	if (typeof options === 'boolean') return options;
	return options.enabled ?? true;
}

function resolveRestoreFocus(options: boolean | FocusTrapOptions): boolean {
	if (typeof options === 'boolean') return true;
	return options.restoreFocus ?? true;
}

function resolveInitialFocus(
	container: HTMLElement,
	initialFocus: FocusTrapOptions['initialFocus']
): HTMLElement | null {
	if (!initialFocus) return null;
	if (typeof initialFocus === 'function') {
		return initialFocus() ?? null;
	}
	if (typeof initialFocus === 'string') {
		return container.querySelector<HTMLElement>(initialFocus);
	}
	return initialFocus;
}

/** `Tab` stops one time in a group of radios: on the one with the focus, or on the checked one. */
function isRadioStop(element: HTMLElement, _: number, elements: HTMLElement[]): boolean {
	const { type, name, form } = element as HTMLInputElement;
	if (type !== 'radio' || !name) return true;
	const group = (elements as HTMLInputElement[]).filter(
		(other) => other.type === type && other.name === name && other.form === form
	);
	const active = group.find((radio) => radio === deepActiveElement());
	return element === (active ?? group.find((radio) => radio.checked) ?? group[0]);
}

function isTabbable(element: Element): boolean {
	return (
		element.matches(FOCUSABLE_SELECTOR) &&
		// A link or a button with a negative `tabindex` takes the focus, but not from `Tab`.
		!(Number(element.getAttribute('tabindex')) < 0) &&
		// Also for a control in a `<fieldset disabled>`.
		!element.matches(':disabled') &&
		// The content of a closed `<details>` has boxes, and it does not take the focus.
		(element.checkVisibility?.() ?? element.getClientRects().length > 0) &&
		getComputedStyle(element).visibility !== 'hidden'
	);
}

/**
 * Adds to `stops` each of the elements, and of what they show, that a `Tab` can reach, and `also`.
 * A web component shows its open shadow root, and a slot there shows what the component got.
 */
function addStops(elements: Iterable<Element>, stops: HTMLElement[], also?: Element | null) {
	for (const element of elements) {
		if (element.hasAttribute('inert')) continue;
		if (element === also || isTabbable(element)) stops.push(element as HTMLElement);
		const slotted = (element as HTMLSlotElement).assignedElements?.();
		addStops(slotted?.length ? slotted : (element.shadowRoot ?? element).children, stops, also);
	}
	return stops;
}

/** The elements in `container` that a `Tab` can reach, in DOM order. */
export function getFocusableElements(container: HTMLElement): HTMLElement[] {
	return container.closest('[inert]') ? [] : addStops(container.children, []).filter(isRadioStop);
}

/** Whether the focus is on nothing, or still in `container` that is closing. */
function isFocusInsideOrLost(container: HTMLElement): boolean {
	const active = document.activeElement;
	return active === null || active === document.body || container.contains(active);
}

/**
 * Svelte action that traps focus within an element.
 *
 * @example
 * ```svelte
 * <div use:focusTrap={isOpen}>
 *   <button>First</button>
 *   <button>Last</button>
 * </div>
 * ```
 */
export function focusTrap(node: HTMLElement, options: boolean | FocusTrapOptions = true) {
	const trap: Trap = { previous: null, parent: undefined, owesFocus: false };
	trapsByNode.set(node, trap);
	const isTopmost = () => activeTraps.at(-1) === trap;
	let enabled = resolveEnabled(options);
	let restoreFocus = resolveRestoreFocus(options);
	let initialFocus = typeof options === 'boolean' ? undefined : options.initialFocus;
	let pendingInitialFocusFrame: number | undefined;
	let isWaiting = false;

	function handleKeydown(event: KeyboardEvent) {
		if (event.key !== 'Tab' || event.defaultPrevented) return;
		// Only the topmost active trap arbitrates Tab; ancestor traps under a
		// nested overlay must not intercept it.
		if (!isTopmost()) return;
		// A surface that stays reachable behind the modal, such as a toast viewport, manages its
		// own Tab while the focus is in it, and sends the focus back on its own.
		const focused = document.activeElement;
		if (focused?.closest(`[${HIDE_OUTSIDE_EXEMPT_ATTRIBUTE}]`)) return;

		// A layer with no trap above the panel, such as a menu or a non-modal popover, is in a portal.
		// `Tab` moves in it, and comes back to the panel after its last stop. The layer can have its
		// own rule for the key, thus the trap waits until the event gets to the window. That rule can
		// move the focus out of the layer, as a menu does. Each `Tab` runs the code below one time.
		const layer =
			focused && isTargetInTopLayerAbove(node, focused) && focused.closest(TOP_LAYER_SELECTOR);
		if (event.currentTarget === document) {
			isWaiting = !!layer;
			if (isWaiting) return;
		} else if (!isWaiting) return;

		// By place: a press can put the focus on an element that `Tab` does not reach, and after the
		// last stop (or before the first one) the browser leaves the trap.
		const active = deepActiveElement();
		const stops = addStops(layer ? [layer] : node.children, [], active).filter(isRadioStop);
		const at = stops.indexOf(active as HTMLElement);
		const next = event.shiftKey ? -1 : 0;
		if (at === -1 || at === (next ? 0 : stops.length - 1)) {
			event.preventDefault();
			(getFocusableElements(node).at(next) ?? node).focus();
		}
	}

	function activate() {
		const focusedBefore = document.activeElement as HTMLElement;
		// A layer can open as another one closes, such as a dialog from a command menu, and the
		// focus is still in the closed one. It returns the focus where that one would. When that one
		// is this trap, which opens again, it keeps what it had.
		let owing = owingTrapAround(focusedBefore);
		while (owing && owing !== trap && owing.parent && !activeTraps.includes(owing.parent)) {
			owing = owing.parent;
		}
		if (!owing) {
			const trigger = typeof options === 'object' && options.trigger;
			trap.previous =
				(focusedBefore === document.body && trigger) || (deepActiveElement() as HTMLElement);
			trap.parent = activeTraps.at(-1);
		} else if (owing !== trap) {
			({ previous: trap.previous, parent: trap.parent } = owing);
		}
		activeTraps.push(trap);
		trap.owesFocus = false;

		if (!node.hasAttribute('tabindex')) {
			node.setAttribute('tabindex', '-1');
		}

		pendingInitialFocusFrame = requestAnimationFrame(() => {
			pendingInitialFocusFrame = undefined;
			// A trap stacked above us activated (or we deactivated) before this
			// frame — applying initial focus now would steal it from that layer.
			if (!isTopmost()) return;
			const active = document.activeElement;
			// The same for a layer with no trap, such as a menu: it is in a portal, not in the panel. A
			// layer that had the focus before this trap opened does lose it.
			if (active && active !== focusedBefore && isTargetInTopLayerAbove(node, active)) return;
			// A part in the panel already placed the focus, as a menu in a drawer does when it
			// opens. Moving it again would fight that part. An explicit `initialFocus` still wins.
			if (!initialFocus && active && active !== node && node.contains(active)) return;

			const initialFocusTarget = resolveInitialFocus(node, initialFocus);
			const modality = getInteractionModality();
			if (initialFocusTarget && initialFocusTarget.isConnected) {
				focusWithModality(initialFocusTarget, modality, FOCUS_WITHOUT_SCROLL);
				return;
			}

			const focusableElements = getFocusableElements(node);
			if (focusableElements.length > 0) {
				focusWithModality(focusableElements[0], modality, FOCUS_WITHOUT_SCROLL);
				return;
			}

			focusWithModality(node, modality, FOCUS_WITHOUT_SCROLL);
		});

		document.addEventListener('keydown', handleKeydown, true);
		window.addEventListener('keydown', handleKeydown);
	}

	function deactivate() {
		const index = activeTraps.lastIndexOf(trap);
		if (index !== -1) {
			activeTraps.splice(index, 1);
		}

		if (pendingInitialFocusFrame !== undefined) {
			cancelAnimationFrame(pendingInitialFocusFrame);
			pendingInitialFocusFrame = undefined;
		}

		document.removeEventListener('keydown', handleKeydown, true);
		window.removeEventListener('keydown', handleKeydown);

		// A modal marks the page `inert` until its own cleanup runs, which can come after this one in
		// the same update, and `focus()` on an inert element does nothing. The retry costs nothing
		// when the first attempt worked.
		if (!restoreFocus) return;
		returnFocus();
		if (trap.owesFocus) queueMicrotask(returnFocus);
	}

	function returnFocus() {
		trap.owesFocus = true;
		// Only as a fallback: if something else (e.g. the overlay's own close handler focusing its
		// trigger) already moved focus outside the trapped subtree, restoring here would stomp that
		// deliberate move.
		if (!isFocusInsideOrLost(node)) return;
		// One action can close a dialog and the one below it. The element to return to then goes away
		// with the lower one, and the focus goes to where that one would return it.
		let { previous, parent } = trap;
		while (parent && !activeTraps.includes(parent)) ({ previous, parent } = parent);
		if (previous?.isConnected) {
			if (waitForPage(previous, returnFocus, true)) return;
			returnFocusTo(previous, FOCUS_WITHOUT_SCROLL);
		}
		trap.owesFocus = deepActiveElement() !== previous;
	}

	if (enabled) {
		activate();
	}

	return {
		update(newOptions: boolean | FocusTrapOptions) {
			const nextEnabled = resolveEnabled(newOptions);

			// Apply the new option values BEFORE toggling activation, so a
			// deactivation triggered by this update honors the options it was
			// called with (e.g. `enabled: false, restoreFocus: false`).
			options = newOptions;
			restoreFocus = resolveRestoreFocus(newOptions);
			initialFocus = typeof newOptions === 'boolean' ? undefined : newOptions.initialFocus;

			if (nextEnabled && !enabled) {
				activate();
			} else if (!nextEnabled && enabled) {
				deactivate();
			}

			enabled = nextEnabled;
		},
		destroy() {
			if (enabled) {
				deactivate();
			} else if (trap.owesFocus) {
				// A popover over a dialog has the focus until it goes away together with the panel.
				queueMicrotask(returnFocus);
			}
		}
	};
}

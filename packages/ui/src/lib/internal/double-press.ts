import { browser } from './environment.js';

// A browser fires `dblclick` for two presses close in time and space, and it does not check
// that both landed on the same element. Chrome on Android merges two quick taps on adjacent
// rows into one `dblclick` on the second row. So the last two presses are kept here, for the
// whole document: a press outside a guarded element still counts as the first of the pair.
// The event objects keep their target, time and position after the dispatch.
let previous: PointerEvent | null = null;
let last: PointerEvent | null = null;
let listening = false;

// The browser applies the system settings for a mouse. A finger or a pen gets these limits.
const TOUCH_MAX_DELAY_MS = 500;
const TOUCH_MAX_DISTANCE_PX = 16;

function recordPress(event: PointerEvent) {
	previous = last;
	last = event;
}

/** Starts to record the presses. Call it when a component that reads them is created. */
export function trackDoublePresses() {
	if (!browser || listening) return;
	listening = true;
	// Capture on the window: a handler that stops the propagation must not hide a press.
	window.addEventListener('pointerdown', recordPress, { capture: true, passive: true });
}

function isInside(press: PointerEvent | null, element: Element) {
	return press !== null && press.target instanceof Node && element.contains(press.target);
}

/**
 * Whether the `dblclick` that reached `element` came from two presses on `element`.
 *
 * A `dblclick` whose last press was not on `element` comes from a script or an assistive
 * technology, which has no presses to compare, so it is accepted as before.
 */
export function isSameTargetDoublePress(element: Element) {
	if (!isInside(last, element)) return true;
	if (!isInside(previous, element)) return false;
	const second = last!;
	const first = previous!;
	if (second.pointerType === 'mouse' && first.pointerType === 'mouse') return true;
	return (
		second.timeStamp - first.timeStamp <= TOUCH_MAX_DELAY_MS &&
		Math.hypot(second.clientX - first.clientX, second.clientY - first.clientY) <=
			TOUCH_MAX_DISTANCE_PX
	);
}

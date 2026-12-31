/**
 * A browser moves a tap to the nearest button: a tap on the text of a short tag then clicks its
 * remove button. Only the point of `pointerdown` says where the finger was. WebKit gives that
 * event to the text and Chromium gives it to the button, thus its target says nothing.
 */
const TAG = '[data-tag-id], [data-tags-input-tag]';

// The tag under the finger and what it touched there, from the press to the end of its click.
let press: { tag: Element; hit: Element } | null = null;

function onPointerDown(event: PointerEvent) {
	press = null;
	// A press that a browser can move to a remove button starts in a tag, or goes to that button.
	const target = event.composedPath()[0];
	if (!(target instanceof Element) || !target.closest(TAG)) return;

	const root = target.getRootNode() as Document | ShadowRoot;
	const hit = root.elementFromPoint(event.clientX, event.clientY);
	const tag = hit?.closest(TAG);
	if (hit && tag) press = { tag, hit };
}

function endPress() {
	press = null;
}

// After the handlers of the click: the next click can have no press, as one from a screen reader.
function onClick() {
	setTimeout(endPress);
}

/** Hears the presses of the page. The listeners are the same for each caller: one of each. */
export function watchPresses() {
	document.addEventListener('pointerdown', onPointerDown, true);
	document.addEventListener('pointercancel', endPress, true);
	document.addEventListener('click', onClick, true);
}

/** The tag that the finger is on, when the finger is not on `button`. */
export function tagBesidePress(button: Element): Element | null {
	return press && !button.contains(press.hit) ? press.tag : null;
}

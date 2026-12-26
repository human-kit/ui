import { browser } from '../internal/environment.js';

/**
 * The message that Firefox shows at the first invalid control when a form refuses a submit.
 *
 * Firefox removes it when that control loses the focus, or when an `input` event makes it valid. A
 * native control that gives the focus to another element lost it before the message opened, and a
 * value that a script writes sends no `input` event. In the two cases the message stays, and it
 * takes each press on what is under it: the submit button, or the control itself.
 *
 * Thus the next key or press of the user removes it. The only way to do that is a `blur` of the
 * native control: Firefox does not listen to the events that a script makes. The other browsers
 * remove the message by themselves, and nothing here runs in them.
 */
export const keepsRefusalMessage = browser && /firefox/i.test(navigator.userAgent);

type NativeControl = HTMLInputElement | HTMLSelectElement;

let pending: NativeControl | null = null;
let closing = false;

const ONE_TIME = { capture: true, once: true };

/** Whether a `focus` or a `blur` is only the one that removes the message. */
export function isClosingRefusalMessage(): boolean {
	return closing;
}

function close() {
	const native = pending;
	pending = null;
	// Nothing to do for the second of the two listeners, or for a control that is gone.
	if (!native?.isConnected) return;
	const active = document.activeElement as HTMLElement | null;
	closing = true;
	// A control that gives the focus away does so again here, and that is its `blur`.
	if (active !== native) native.focus({ preventScroll: true });
	native.blur();
	active?.focus({ preventScroll: true });
	closing = false;
}

/** Removes the message of `native` at the next key or press. For a control that hands over. */
export function closeRefusalMessageLater(native: NativeControl) {
	if (!keepsRefusalMessage || closing || native.validity.valid) return;
	pending = native;
	addEventListener('keydown', close, ONE_TIME);
	addEventListener('pointerdown', close, ONE_TIME);
}

/**
 * The same for a hidden native control with no size of its own. The message opens under the native
 * control, thus it takes the size of `control`: under one pixel, the message would be over it.
 */
export function placeRefusalMessage(native: NativeControl, control: HTMLElement) {
	if (!keepsRefusalMessage || closing || native.validity.valid) return;
	native.style.width = `${control.offsetWidth}px`;
	native.style.height = `${control.offsetHeight}px`;
	closeRefusalMessageLater(native);
}

/** The same for a text input that keeps the focus, and whose value a script can write. */
export function watchRefusalMessage(input: HTMLInputElement) {
	if (keepsRefusalMessage) {
		input.addEventListener('invalid', () => {
			// `checkValidity()` also sends `invalid`, and the browser focuses only the first control.
			setTimeout(() => {
				if (document.activeElement === input) closeRefusalMessageLater(input);
			});
		});
	}
}

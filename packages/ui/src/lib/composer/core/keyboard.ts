/** The height that an on-screen keyboard takes at least. The bar of a real keyboard is lower. */
const KEYBOARD_HEIGHT = 120;

type Page = Pick<Window, 'navigator' | 'visualViewport' | 'innerHeight'> & { top: unknown };

/** Whether an on-screen keyboard covers the page. A frame cannot see it, and says `true`. */
function isCovered(page: Page) {
	const viewport = page.visualViewport;
	return (
		page.top !== page ||
		!viewport ||
		// A zoom makes the viewport smaller too, thus `scale`.
		page.innerHeight - viewport.height * viewport.scale > KEYBOARD_HEIGHT
	);
}

/**
 * Tells the on-screen keyboard of a phone or a tablet from a real one. No event says it, and the
 * pointer type cannot tell: a tablet can have a keyboard, and a laptop a touch screen. In doubt it
 * says "on-screen": Enter then adds a line, and a send could not be undone.
 *
 * - An on-screen keyboard makes the visual viewport shorter. A floating one does not.
 * - Android: only a real key has a `code`. The input method can take the key and send it again with
 *   no `code` and no Shift. Then only the `keyup` keeps them, thus the letters before Enter tell.
 * - iOS: each key has a `code`, but an on-screen capital has Shift with no event for that key.
 *
 * Give it each `keydown` and `keyup` of the editor.
 */
export function watchKeyboard(page: Page = globalThis as unknown as Page) {
	const ios = /Mac|iP/.test(page.navigator?.platform);
	let real = ios;
	let shift = false;
	// The Shift of the last press: on iOS, the editor gets Enter when Shift can be up already.
	let pressed = false;
	// The key presses with no `code` since the last event with one. One Enter can give two.
	let loose = 0;
	return {
		see(event: Pick<KeyboardEvent, 'type' | 'key' | 'code' | 'shiftKey'>) {
			const down = event.type === 'keydown';
			if (event.code) {
				if (!ios || event.key === 'Shift') real = true;
				else if (down && event.shiftKey && !shift && !isCovered(page)) real = false;
				shift = event.shiftKey;
				loose = 0;
			} else if (down && ++loose > 2) real = false;
			if (down) pressed = shift;
		},
		/** Whether the next Enter comes from an on-screen keyboard. */
		isOnScreen: () =>
			page.navigator.maxTouchPoints > 0 && (!real || ((ios || loose > 0) && isCovered(page))),
		/** Whether the last press had the Shift key of a real keyboard. */
		isShift: () => real && pressed
	};
}

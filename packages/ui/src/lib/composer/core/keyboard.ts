/** The height that an on-screen keyboard takes at least. The bar of a real keyboard is lower. */
const KEYBOARD_HEIGHT = 120;
/** The longest time, in ms, from the release of a real key to the press that Android sends for it. */
const LATE = 500;

type Page = Pick<Window, 'navigator' | 'visualViewport' | 'innerHeight'> & { top: unknown };

/** The height that the user sees of the page. A zoom makes the viewport smaller, thus `scale`. */
function seenHeight({ visualViewport: viewport }: Page) {
	return viewport ? viewport.height * viewport.scale : 0;
}

/**
 * Tells the on-screen keyboard of a phone or a tablet from a real one. No event says it, and the
 * pointer type cannot tell: a tablet can have a keyboard, and a laptop a touch screen. In doubt it
 * says "on-screen": Enter then adds a line, and a send could not be undone.
 *
 * - An on-screen keyboard makes the visual viewport shorter than the window. When the page asks the
 *   window to shrink too, it is shorter than at the last real key. A floating keyboard covers the
 *   page and changes nothing, and a frame cannot see the viewport of the page.
 * - Android: only a real key has a `code`. The input method can take the key and send it again with
 *   no `code` and no Shift. Then only the `keyup` keeps them, thus the letters before Enter tell.
 *   On a slow phone, that `keyup` comes before the press, and the Shift can be up already.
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
	// The real releases of Enter whose press did not come yet, each with its Shift.
	let early: { shift: boolean; time: number }[] = [];
	// The time of the last Enter whose real release can still come.
	let entered = -LATE;
	// Whether the last press with no `code` was a part of a composition, which can use the Enter.
	let composing = false;
	// The time of the last Shift event when no other key came after it: its key can still come.
	let alone = 0;
	// What the user saw of the page at the last key with a `code`.
	let seen = 0;
	const isCovered = () =>
		page.top !== page || Math.max(page.innerHeight, seen) - seenHeight(page) > KEYBOARD_HEIGHT;
	return {
		see(
			event: Pick<KeyboardEvent, 'type' | 'key' | 'code' | 'shiftKey' | 'isComposing' | 'timeStamp'>
		) {
			const down = event.type === 'keydown';
			const enter = event.key === 'Enter';
			const time = event.timeStamp;
			const isShiftAlone = alone > 0 && time - alone < LATE;
			if (event.code) {
				if (!ios || event.key === 'Shift') real = true;
				else if (down && event.shiftKey && !shift && !isCovered()) real = false;
				shift = event.shiftKey;
				if (enter && down) early = [];
				else if (enter && !composing && time - entered >= LATE)
					early.push({ shift: shift || isShiftAlone, time });
				if (enter) entered = down ? time : -LATE;
				alone = event.key === 'Shift' && (down || alone > 0) ? time : 0;
				composing = false;
				loose = 0;
				seen = seenHeight(page);
			} else if (down) {
				composing = event.isComposing;
				if (composing) early = [];
				if (++loose > 2) real = false;
				if (enter) {
					early = early.filter((release) => time - release.time < LATE);
					const release = early.shift();
					alone = 0;
					if (release) {
						// Its release came from a real key, thus this press says nothing new.
						real = true;
						loose = 0;
						pressed = shift || release.shift;
						return;
					}
					entered = time;
				}
			}
			if (down) pressed = shift || (enter && !event.code && isShiftAlone);
		},
		/** Whether the next Enter comes from an on-screen keyboard. */
		isOnScreen: () =>
			page.navigator.maxTouchPoints > 0 && (!real || ((ios || loose > 0) && isCovered())),
		/** Whether the last press had the Shift key of a real keyboard. */
		isShift: () => real && pressed
	};
}

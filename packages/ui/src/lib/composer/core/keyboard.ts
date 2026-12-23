/** The height that an on-screen keyboard takes at least. The bar of a real keyboard is lower. */
const KEYBOARD_HEIGHT = 120;
/** The longest time, in ms, from the release of a real key to the press that Android sends for it. */
const LATE = 500;
/** The longest time, in ms, between two presses that an input method sends for one key. */
const BURST = 50;

type Page = Pick<Window, 'navigator' | 'visualViewport' | 'innerHeight' | 'innerWidth'> &
	Partial<Pick<Window, 'document' | 'matchMedia' | 'addEventListener' | 'removeEventListener'>> & {
		top: unknown;
	};

/** The height that the user sees of the page. A zoom makes the viewport smaller, thus `scale`. */
function seenHeight({ visualViewport: viewport, innerHeight }: Page) {
	return viewport ? viewport.height * viewport.scale : innerHeight;
}

/**
 * Tells the on-screen keyboard of a phone or a tablet from a real one. No event says it, and the
 * pointer type cannot tell: a tablet can have a keyboard, and a laptop a touch screen. In doubt it
 * says "on-screen": Enter then adds a line, and a send could not be undone.
 *
 * - A covered page has an on-screen keyboard, whatever the keys say. The keyboard makes the visual
 *   viewport shorter than the window. In some browsers, or when the page asks for it, the window
 *   shrinks too: it is then shorter than before at the same width. A floating keyboard covers the
 *   page and changes nothing, and a frame cannot see the viewport of the page.
 * - Android: the `code` comes from the scan code that the sender puts in the event. The input method
 *   API of Android leaves it out, but a keyboard can put one in its Enter, its Backspace or its
 *   digits, thus these prove nothing. A letter with a `code` proves a real keyboard: on-screen
 *   letters come as text. The input method can take the press of a real key and send it again, with
 *   no `code` and no Shift. Then only the `keyup` keeps them. On a slow phone, that `keyup` comes
 *   before the press, and the Shift can be up already.
 * - iOS: each key has a `code`, but an on-screen capital has Shift with no event for that key.
 * - A laptop with a touch screen: any `code` is of its keyboard.
 *
 * Give it each `keydown` and `keyup` of the editor.
 */
export function watchKeyboard(page: Page = globalThis as unknown as Page) {
	const ios = /Mac|iP/.test(page.navigator?.platform);
	// A phone or a tablet. The desktop version of a site hides the name of the system.
	const isHandheld = () =>
		/Android/.test(page.navigator.userAgent) || !!page.matchMedia?.('(pointer: coarse)').matches;
	let real = ios;
	let shift = false;
	// The Shift of the last press: on iOS, the editor gets Enter when Shift can be up already.
	let pressed = false;
	// The key presses with no `code` since the last proof of a real key. One Enter can give many at
	// once, when the input method also corrects the word: they count as one.
	let loose = 0;
	let loosened = -BURST;
	// The real releases of Enter whose press did not come yet, each with its Shift.
	let early: { shift: boolean; time: number; real: boolean }[] = [];
	// The keys that are down and had a `code` in their press.
	const held = new Set<string>();
	// The time of the last Enter whose real release can still come.
	let entered = -LATE;
	// Whether the last press with no `code` was a part of a composition, which can use the Enter.
	let composing = false;
	// The time of the last Shift event when no other key came after it: its key can still come.
	let alone = 0;
	// The size of the window with no keyboard over it.
	let full = { width: 0, height: 0 };
	const measure = () => {
		const { innerWidth: width, innerHeight: height, document } = page;
		const focus = document?.activeElement;
		// While something has the focus, a shorter window can be the work of a keyboard.
		if (width !== full.width || height > full.height || !focus || focus === document?.body)
			full = { width, height };
	};
	const isFrame = () => page.top !== page;
	const isCovered = () => {
		if (isFrame()) return ios;
		measure();
		// The user of a laptop can make the window shorter at any time.
		const height = ios || isHandheld() ? full.height : page.innerHeight;
		return height - seenHeight(page) > KEYBOARD_HEIGHT;
	};
	return {
		/** Follows the size of the window. Returns the function that stops it. */
		listen() {
			measure();
			page.addEventListener?.('resize', measure);
			return () => page.removeEventListener?.('resize', measure);
		},
		see(
			event: Pick<KeyboardEvent, 'type' | 'key' | 'code' | 'shiftKey' | 'isComposing' | 'timeStamp'>
		) {
			const down = event.type === 'keydown';
			const enter = event.key === 'Enter';
			const time = event.timeStamp;
			const isShiftAlone = alone > 0 && time - alone < LATE;
			if (event.code) {
				// The release of a key whose press had no `code`, or did not come yet.
				const isLate = !down && !held.delete(event.code);
				if (down) held.add(event.code);
				if (ios) {
					if (event.key === 'Shift') real = true;
					else if (down && event.shiftKey && !shift && !isCovered()) real = false;
				} else if (/^Key/.test(event.code) || !isHandheld()) {
					real = true;
					// In Firefox the release of a letter can come first: its press is then still to come.
					loose = isLate && loose < 1 ? -1 : 0;
				} else if (enter && real) loose = 0;
				shift = event.shiftKey;
				if (enter && down) early = [];
				else if (enter && isLate && !composing && time - entered >= LATE)
					early.push({ shift: shift || isShiftAlone, time, real });
				if (enter) entered = down ? time : -LATE;
				alone = event.key === 'Shift' && (down || alone > 0) ? time : 0;
				composing = false;
			} else if (down) {
				composing = event.isComposing;
				if (composing) early = [];
				if (loose < 1 || time - loosened > BURST) loose++;
				loosened = time;
				if (loose > 1) real = false;
				if (enter) {
					early = early.filter((release) => time - release.time < LATE);
					const release = early.shift();
					alone = 0;
					if (release) {
						// This press is of a key that was released before, thus it says nothing new.
						real = release.real;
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
			(page.navigator.maxTouchPoints > 0 || (!ios && isHandheld())) && (!real || isCovered()),
		/** Whether the last press had the Shift key of a real keyboard. */
		isShift: () => real && pressed
	};
}

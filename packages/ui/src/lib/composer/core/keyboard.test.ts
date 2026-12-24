import { describe, expect, it } from 'vitest';
import { watchKeyboard } from './keyboard.js';

type Options = {
	platform?: string;
	touch?: number;
	height?: number;
	userAgent?: string;
	/** The main pointer is a finger. */
	coarse?: boolean;
	scale?: number;
	frame?: boolean;
};

const FULL = 659;
const COVERED = 391;

/** A page with the values that the devices gave. */
function watch(options: Options) {
	const { platform = 'iPhone', touch = 5, height = FULL, scale = 1, frame } = options;
	const { userAgent = '', coarse = false } = options;
	const page = {
		navigator: { platform, maxTouchPoints: touch, userAgent },
		matchMedia: () => ({ matches: coarse }),
		innerWidth: 390,
		document: { body: {}, activeElement: {} },
		innerHeight: FULL,
		visualViewport: { height, scale },
		top: null as unknown
	};
	page.top = frame ? {} : page;
	let resize = () => {};
	Object.assign(page, {
		addEventListener: (_type: string, listener: () => void) => (resize = listener),
		removeEventListener: () => (resize = () => {})
	});
	const keyboard = watchKeyboard(page as never);
	const stop = keyboard.listen();
	let now = 5000;
	return {
		keyboard,
		page,
		stop,
		/** Gives the window a height, and takes the focus or not. */
		resizeTo(height: number, focused = true) {
			page.document.activeElement = focused ? {} : page.document.body;
			page.visualViewport.height = page.innerHeight = height;
			resize();
			page.document.activeElement = {};
		},
		/**
		 * Plays events as `down|up key code [shift|composing]`, with `-` for an empty `code`. `next`
		 * is the time to the next key of the user.
		 */
		play(...events: string[]) {
			for (const event of events) {
				if (event === 'next') {
					now += 120;
					continue;
				}
				const [type, key, code, state] = event.split(' ');
				keyboard.see({
					type: `key${type}`,
					key,
					code: code === '-' ? '' : code,
					shiftKey: state === 'shift',
					isComposing: state === 'composing',
					timeStamp: (now += 4)
				});
			}
			return keyboard.isOnScreen();
		},
		wait(ms: number) {
			now += ms;
		},
		/** What the composer does with the Enter that came last. */
		result: () =>
			keyboard.isOnScreen() ? 'on-screen' : keyboard.isShift() ? 'Shift+Enter' : 'Enter'
	};
}

// Recorded with Chrome and Gboard on Android 14 and 16, and with Safari on iOS 18.
const ANDROID_LETTER = ['next', 'down Unidentified -', 'up Unidentified -'];
const ANDROID_ENTER = ['next', 'down Unidentified -', 'up Unidentified -', 'down Enter -'];
/** The input method also corrects the word: it deletes the old one and writes the new one. */
const ANDROID_CORRECTION = ['down Unidentified -', 'up Unidentified -'];
const ANDROID_CORRECTED_ENTER = [
	...['next', ...ANDROID_CORRECTION, ...ANDROID_CORRECTION],
	...ANDROID_ENTER.slice(1)
];
/** Android 16: the input method takes the real key and sends it again. */
const ANDROID_FORWARDED_LETTER = [...ANDROID_LETTER, 'up a KeyA'];
const ANDROID_SHIFT = 'down Shift ShiftLeft shift';
/** The same on a slow phone: the user let go of the keys before the input method sent the Enter. */
const LATE_SHIFT_ENTER = [ANDROID_SHIFT, 'up Enter Enter shift', 'up Shift ShiftLeft'];
const LATE_ENTER = 'up Enter Enter';
const IOS_LETTERS = ['down A KeyA shift', 'down b KeyB', 'up A KeyA', 'up b KeyB'];
const IOS_REAL_LETTER = ['down a KeyA', 'up a KeyA'];

describe('watchKeyboard', () => {
	describe('Android', () => {
		const android = { platform: 'Linux armv81', userAgent: 'Android 16' };

		it('finds the on-screen keyboard, also when it floats', () => {
			for (const height of [COVERED, FULL]) {
				expect(watch({ ...android, height }).play(...ANDROID_ENTER)).toBe(true);
				expect(watch({ ...android, height }).play(...ANDROID_LETTER, 'down Enter -')).toBe(true);
			}
		});

		it('finds a real keyboard by a letter with a code', () => {
			const { play, result } = watch(android);
			expect(play('down h KeyH', 'up h KeyH', 'down Enter Enter')).toBe(false);
			expect(result()).toBe('Enter');
			play('up Enter Enter', ANDROID_SHIFT, 'down Enter Enter shift');
			expect(result()).toBe('Shift+Enter');
		});

		// How the Enter of an on-screen keyboard reaches the page. The scan code of the Android event
		// becomes the `code`: `web_input_event_builders_android.cc` of Chromium, and
		// `GeckoEditableSupport.cpp` of Firefox.
		//
		// | The keyboard calls                          | Chromium            | Firefox             |
		// | ------------------------------------------- | ------------------- | ------------------- |
		// | `commitText("\n")`                          | Enter with no code  | text with no key    |
		// | `performEditorAction()`, with enterkeyhint  | Enter with no code  | Enter with no code  |
		// | `sendDownUpKeyEvents()`: scan code 0        | Enter with no code  | Enter with no code  |
		// | `sendKeyEvent()` with its own scan code     | Enter with a code   | Enter with a code   |
		//
		// The sources of AOSP and HeliBoard have the first three. The last one is for each keyboard
		// whose source is not public. The letters come as text: a press with no code, or none at all.
		describe.each([
			['no code', '-'],
			['a code', 'Enter']
		])('Enter of an on-screen keyboard with %s', (_name, code) => {
			const press = [`down Enter ${code}`, `up Enter ${code}`];
			const words = {
				'no letter': [],
				letters: [...ANDROID_LETTER, ...ANDROID_LETTER, ...ANDROID_LETTER],
				'digits and a delete with a code': [
					...ANDROID_LETTER,
					...['down 1 Digit1', 'up 1 Digit1', 'down Backspace Backspace', 'up Backspace Backspace']
				],
				'a volume key': [
					...['down AudioVolumeUp AudioVolumeUp', 'up AudioVolumeUp AudioVolumeUp'],
					...ANDROID_LETTER
				]
			};
			it.each(Object.entries(words))('is on-screen after %s', (_words, letters) => {
				for (const options of [{}, { height: COVERED }, { frame: true }]) {
					const { play } = watch({ ...android, ...options });
					for (let line = 0; line < 3; line++) {
						expect(play(...letters, press[0])).toBe(true);
						play(press[1]);
					}
				}
			});

			it('is on-screen over a covered page, also when all the keys have a code', () => {
				const letters = ['down h KeyH', 'up h KeyH'];
				expect(watch({ ...android, height: COVERED }).play(...letters, press[0])).toBe(true);
				// The window shrinks too: Firefox, and `interactive-widget=resizes-content`.
				const { play, page } = watch(android);
				page.visualViewport.height = page.innerHeight = COVERED;
				expect(play(...letters, press[0])).toBe(true);
				page.visualViewport.height = page.innerHeight = FULL;
				expect(play(...letters, 'down Enter Enter')).toBe(false);
			});
		});

		it('takes the height of the window after a rotation', () => {
			const { play, page } = watch(android);
			const letters = ['down h KeyH', 'up h KeyH', 'down Enter Enter'];
			page.innerWidth = FULL;
			page.visualViewport.height = page.innerHeight = 340;
			expect(play(...letters)).toBe(false);
			page.visualViewport.height = page.innerHeight = 150;
			expect(play(...letters)).toBe(true);
		});

		it('takes a window that gets shorter with no focus as a smaller window', () => {
			const { play, resizeTo, stop } = watch(android);
			const letters = ['down h KeyH', 'up h KeyH', 'down Enter Enter'];
			// Two applications share the screen of a tablet with a keyboard.
			resizeTo(COVERED, false);
			expect(play(...letters)).toBe(false);
			resizeTo(COVERED - 200);
			expect(play(...letters)).toBe(true);
			resizeTo(FULL);
			expect(play(...letters)).toBe(false);
			stop();
			resizeTo(COVERED, false);
			expect(play(...letters)).toBe(true);
		});

		it('finds a phone that shows the desktop version of a site', () => {
			const desktop = { platform: 'Linux x86_64', coarse: true };
			expect(watch(desktop).play('down Enter Enter')).toBe(true);
			expect(watch({ ...desktop, touch: 0 }).play('down Enter Enter')).toBe(true);
		});

		it('uses the letters in a frame', () => {
			const { play } = watch({ ...android, frame: true });
			expect(play(...ANDROID_FORWARDED_LETTER, ...ANDROID_ENTER)).toBe(false);
			expect(play('up Enter Enter', ...ANDROID_LETTER, ...ANDROID_LETTER, 'down Enter Enter')).toBe(
				true
			);
		});

		it('finds a real keyboard whose keys the input method sends again', () => {
			const { play, keyboard } = watch(android);
			expect(play(...ANDROID_FORWARDED_LETTER, ...ANDROID_ENTER)).toBe(false);
			expect(keyboard.isShift()).toBe(false);
			expect(play('up Enter Enter', ANDROID_SHIFT, ...ANDROID_ENTER)).toBe(false);
			expect(keyboard.isShift()).toBe(true);
			play('up Enter Enter shift', 'up Shift ShiftLeft', ...ANDROID_ENTER);
			expect(keyboard.isShift()).toBe(false);
		});

		it('finds a real keyboard when the input method corrects the word at Enter', () => {
			const { play, result } = watch(android);
			for (let i = 0; i < 3; i++) {
				play(...ANDROID_FORWARDED_LETTER, ...ANDROID_CORRECTED_ENTER);
				expect(result()).toBe('Enter');
				play('up Enter -', 'up Enter Enter');
			}
			// The same presses, one after the other, are letters on the screen.
			play(...ANDROID_LETTER, ...ANDROID_LETTER, ...ANDROID_ENTER);
			expect(result()).toBe('on-screen');
		});

		it('is in doubt with Enter until the first letter, and says on-screen', () => {
			const { play } = watch(android);
			expect(play(...ANDROID_ENTER)).toBe(true);
			expect(play('up Enter Enter', ...ANDROID_ENTER)).toBe(true);
			expect(play('up Enter Enter', ...ANDROID_FORWARDED_LETTER, ...ANDROID_ENTER)).toBe(false);
			expect(play('up Enter Enter', ...ANDROID_ENTER)).toBe(false);
		});

		// Recorded with Firefox 162 on Android 16.
		it('does not take the digits of an on-screen keyboard in Firefox as real keys', () => {
			const digits = ['next', 'down 1 -', 'up 1 Digit1', 'down 2 -', 'up 2 Digit2'];
			const remove = ['down Backspace Backspace', 'up Backspace Backspace'];
			const { play } = watch(android);
			for (let i = 0; i < 3; i++) {
				expect(play(...digits, ...remove, 'next', 'down Enter Enter')).toBe(true);
				play('up Enter Enter');
			}
		});

		it('finds a real keyboard in Firefox when a release comes before its press', () => {
			const { play } = watch(android);
			const corrections = ['down Process -', 'up Process -', 'down Process -', 'up Process -'];
			const o = ['next', 'down o -', 'up o -', 'up o KeyO'];
			const k = ['next', 'up k KeyK', 'down k -', 'up k -'];
			for (const word of [[...o, ...k], [...k, ...o], k, [...k, ...k]]) {
				expect(play(...word, 'next', ...corrections, 'down Enter Enter')).toBe(false);
				play('up Enter Enter');
				expect(play(...word, 'next', ...corrections, 'up Enter Enter', 'down Enter Enter')).toBe(
					false
				);
			}
		});

		it('keeps the Shift of an Enter that arrives after the user let go of both', () => {
			const { play, result } = watch(android);
			play(...ANDROID_FORWARDED_LETTER, ...LATE_SHIFT_ENTER, ...ANDROID_ENTER);
			expect(result()).toBe('Shift+Enter');
			// The editor asks again for the paragraph that the input method adds.
			expect(result()).toBe('Shift+Enter');
		});

		it('keeps the Shift when the user lets go of it before Enter', () => {
			const { play, result, wait } = watch(android);
			const shift = [ANDROID_SHIFT, 'up Shift ShiftLeft'];
			play(...ANDROID_FORWARDED_LETTER, ...shift, LATE_ENTER, ...ANDROID_ENTER);
			expect(result()).toBe('Shift+Enter');
			play('up Enter -', ...shift, ...ANDROID_ENTER);
			expect(result()).toBe('Shift+Enter');
			play('up Enter -', LATE_ENTER, ...ANDROID_ENTER);
			expect(result()).toBe('Enter');
			play('up Enter -', LATE_ENTER, ANDROID_SHIFT);
			wait(1000);
			play('up Shift ShiftLeft', LATE_ENTER, ...ANDROID_ENTER);
			expect(result()).toBe('Shift+Enter');
			// A capital letter used the Shift.
			play('up Enter -', LATE_ENTER, ...shift, ...ANDROID_FORWARDED_LETTER, ...ANDROID_ENTER);
			expect(result()).toBe('Enter');
			play('up Enter -', LATE_ENTER, ...shift);
			wait(1000);
			play(...ANDROID_ENTER);
			expect(result()).toBe('Enter');
		});

		it('keeps that Shift for one Enter only', () => {
			const { play, result } = watch(android);
			play(...ANDROID_FORWARDED_LETTER, ...LATE_SHIFT_ENTER, ...ANDROID_ENTER, 'up Enter -');
			play(...ANDROID_ENTER);
			expect(result()).toBe('Enter');
			play('up Enter -', 'up Enter Enter', ...ANDROID_ENTER);
			expect(result()).toBe('Enter');
		});

		it('gives each late Enter its own Shift', () => {
			const { play, result } = watch(android);
			play(...ANDROID_FORWARDED_LETTER, ...LATE_SHIFT_ENTER, LATE_ENTER, ...ANDROID_ENTER);
			expect(result()).toBe('Shift+Enter');
			play('up Enter -', ...ANDROID_ENTER);
			expect(result()).toBe('Enter');
			play('up Enter -', LATE_ENTER, ...LATE_SHIFT_ENTER, ...ANDROID_ENTER);
			expect(result()).toBe('Enter');
			play('up Enter -', ...ANDROID_ENTER);
			expect(result()).toBe('Shift+Enter');
		});

		it('knows a late Enter when the input method also corrects the word', () => {
			const { play, result } = watch(android);
			// The delete and the insert of the correction are key presses too.
			const correction = [...ANDROID_LETTER, ...ANDROID_LETTER];
			play(...ANDROID_FORWARDED_LETTER, ...LATE_SHIFT_ENTER, ...correction, ...ANDROID_ENTER);
			expect(result()).toBe('Shift+Enter');
			play('up Enter -', ...ANDROID_ENTER);
			expect(result()).toBe('Enter');
			play('up Enter -', 'up Enter Enter', ANDROID_SHIFT, ...ANDROID_LETTER);
			play('up Enter Enter shift', 'up Shift ShiftLeft', ...ANDROID_LETTER, ...ANDROID_ENTER);
			expect(result()).toBe('Shift+Enter');
			play('up Enter -', ...ANDROID_ENTER);
			expect(result()).toBe('Enter');
		});

		it('keeps nothing of an Enter that came in time, when Shift goes up first', () => {
			const { play, result } = watch(android);
			play(...ANDROID_FORWARDED_LETTER, ANDROID_SHIFT, ...ANDROID_ENTER, 'up Enter -');
			expect(result()).toBe('Shift+Enter');
			play('up Shift ShiftLeft', 'up Enter Enter', ANDROID_SHIFT, ...ANDROID_ENTER);
			expect(result()).toBe('Shift+Enter');
			play('up Enter -', 'up Shift ShiftLeft', 'up Enter Enter', ...ANDROID_ENTER);
			expect(result()).toBe('Enter');
		});

		it('takes the Enter as a new line while the user holds Shift', () => {
			const { play, result } = watch(android);
			play(...ANDROID_FORWARDED_LETTER, LATE_ENTER, ANDROID_SHIFT, ...ANDROID_ENTER);
			expect(result()).toBe('Shift+Enter');
		});

		it('forgets that Shift after a short time', () => {
			const { play, result, wait } = watch(android);
			play(...ANDROID_FORWARDED_LETTER, ...LATE_SHIFT_ENTER);
			wait(1000);
			play(...ANDROID_ENTER);
			expect(result()).toBe('Enter');
		});

		it('does not keep the Shift of an Enter that came in time', () => {
			const { play, result } = watch(android);
			play(...ANDROID_FORWARDED_LETTER, ANDROID_SHIFT, ...ANDROID_ENTER);
			expect(result()).toBe('Shift+Enter');
			play('up Enter -', 'up Enter Enter shift', 'up Shift ShiftLeft', ...ANDROID_ENTER);
			expect(result()).toBe('Enter');
		});

		it('does not keep the Shift of an Enter that ends a composition', () => {
			const word = ['down Unidentified - composing', 'up Unidentified - composing'];
			const letGo = ['up Enter Enter shift', 'up Shift ShiftLeft'];
			// No Enter comes for this key. Its release comes after the end of the word, or before it.
			for (const events of [
				[...word, ...letGo],
				[...letGo, ...word]
			]) {
				const { play, keyboard } = watch(android);
				play(...ANDROID_FORWARDED_LETTER, ANDROID_SHIFT, ...events, ...ANDROID_ENTER);
				expect(keyboard.isShift()).toBe(false);
			}
		});

		it('sees the user go from the real keyboard to the on-screen one', () => {
			const { play, page } = watch(android);
			play(...ANDROID_FORWARDED_LETTER);
			page.visualViewport.height = COVERED;
			expect(play(...ANDROID_ENTER)).toBe(true);
			// `interactive-widget=resizes-content`: the window gets shorter too.
			page.innerHeight = COVERED;
			expect(play('up Enter Enter')).toBe(true);
			page.visualViewport.height = page.innerHeight = FULL;
			play(...ANDROID_FORWARDED_LETTER);
			page.visualViewport.height = page.innerHeight = COVERED;
			expect(play(...ANDROID_ENTER)).toBe(true);
			page.visualViewport.height = page.innerHeight = FULL;
			expect(play(...ANDROID_LETTER, ...ANDROID_ENTER)).toBe(true);
		});
	});

	describe('iOS', () => {
		it('finds the on-screen keyboard by the viewport', () => {
			expect(watch({ height: COVERED }).play(...IOS_LETTERS, 'down Enter Enter')).toBe(true);
			expect(watch({ height: COVERED }).play('down Enter Enter')).toBe(true);
			// An iPad has the platform of a Mac.
			expect(watch({ platform: 'MacIntel', height: COVERED }).play('down Enter Enter')).toBe(true);
		});

		it('finds a real keyboard, with its bar and with a zoom', () => {
			for (const options of [{}, { height: FULL - 69 }, { height: FULL / 2, scale: 2 }]) {
				expect(watch(options).play(...IOS_REAL_LETTER, 'down Enter Enter')).toBe(false);
			}
		});

		it('finds the floating keyboard of an iPad by a capital with no Shift key', () => {
			const { play } = watch({ platform: 'MacIntel' });
			expect(play(...IOS_LETTERS, 'down Enter Enter')).toBe(true);
			// The Shift key of a real keyboard has its own event.
			expect(play('down Shift ShiftLeft shift', 'down A KeyA shift', 'down Enter Enter')).toBe(
				false
			);
		});

		it('finds the on-screen keyboard with a zoom', () => {
			expect(watch({ height: COVERED / 2, scale: 2 }).play('down Enter Enter')).toBe(true);
		});

		it('keeps the Shift of the press after the user let it go', () => {
			const { play, keyboard } = watch({});
			play('down Shift ShiftLeft shift', 'down Enter Enter shift', 'up Enter Enter shift');
			play('up Shift ShiftLeft');
			expect(keyboard.isShift()).toBe(true);
			play('down Enter Enter');
			expect(keyboard.isShift()).toBe(false);
		});

		it('does not keep the Shift of a release for the next Enter', () => {
			for (const platform of ['iPhone', 'Win32', 'MacIntel']) {
				const { play, result } = watch({ platform });
				play(...IOS_REAL_LETTER, ANDROID_SHIFT, 'down Enter Enter shift');
				expect(result()).toBe('Shift+Enter');
				play('up Enter Enter shift', 'up Shift ShiftLeft', 'down Enter Enter');
				expect(result()).toBe('Enter');
				// The press went to another element.
				play('up Enter Enter', 'up Enter Enter shift', 'up Shift ShiftLeft', 'down Enter Enter');
				expect(result()).toBe('Enter');
			}
		});

		it('is in doubt in a frame, and says on-screen', () => {
			expect(watch({ frame: true }).play(...IOS_REAL_LETTER, 'down Enter Enter')).toBe(true);
		});
	});

	it('never finds an on-screen keyboard on a computer with no touch screen', () => {
		for (const platform of ['Win32', 'MacIntel', 'Linux x86_64']) {
			for (const options of [{ height: 90 }, { frame: true }, {}]) {
				const { play } = watch({ platform, touch: 0, ...options });
				expect(play('down Enter -')).toBe(false);
				expect(play(...ANDROID_ENTER)).toBe(false);
				expect(play('down A KeyA shift', 'down Enter Enter')).toBe(false);
			}
		}
	});

	it('takes the keyboard of a laptop with a touch screen as a real one', () => {
		for (const platform of ['Win32', 'Linux x86_64']) {
			const laptop = { platform, touch: 10 };
			expect(watch({ ...laptop, frame: true }).play('down Enter Enter')).toBe(false);
			const { play, page } = watch(laptop);
			expect(play('down Enter Enter')).toBe(false);
			// The user makes the window shorter.
			page.visualViewport.height = page.innerHeight = 90;
			expect(play('up Enter Enter', 'down Enter Enter')).toBe(false);
			// The keyboard on the screen of a laptop covers the window.
			page.innerHeight = FULL;
			expect(play('up Enter Enter', 'down Enter Enter')).toBe(true);
		}
	});
});

import { describe, expect, it } from 'vitest';
import { watchKeyboard } from './keyboard.js';

type Options = {
	platform?: string;
	touch?: number;
	height?: number;
	scale?: number;
	frame?: boolean;
};

const FULL = 659;
const COVERED = 391;

/** A page with the values that the devices gave. */
function watch({ platform = 'iPhone', touch = 5, height = FULL, scale = 1, frame }: Options) {
	const page = {
		navigator: { platform, maxTouchPoints: touch },
		innerHeight: FULL,
		visualViewport: { height, scale },
		top: null as unknown
	};
	page.top = frame ? {} : page;
	const keyboard = watchKeyboard(page as never);
	return {
		keyboard,
		page,
		/** Plays events as `down|up key code [shift]`, with `-` for an empty `code`. */
		play(...events: string[]) {
			for (const event of events) {
				const [type, key, code, shift] = event.split(' ');
				keyboard.see({
					type: `key${type}`,
					key,
					code: code === '-' ? '' : code,
					shiftKey: !!shift
				});
			}
			return keyboard.isOnScreen();
		}
	};
}

// Recorded with Chrome and Gboard on Android 14 and 16, and with Safari on iOS 18.
const ANDROID_LETTER = ['down Unidentified -', 'up Unidentified -'];
const ANDROID_ENTER = ['down Unidentified -', 'up Unidentified -', 'down Enter -'];
/** Android 16: the input method takes the real key and sends it again. */
const ANDROID_FORWARDED_LETTER = [...ANDROID_LETTER, 'up a KeyA'];
const ANDROID_SHIFT = 'down Shift ShiftLeft shift';
const IOS_LETTERS = ['down A KeyA shift', 'down b KeyB', 'up A KeyA', 'up b KeyB'];
const IOS_REAL_LETTER = ['down a KeyA', 'up a KeyA'];

describe('watchKeyboard', () => {
	describe('Android', () => {
		const android = { platform: 'Linux armv81' };

		it('finds the on-screen keyboard, also when it floats', () => {
			for (const height of [COVERED, FULL]) {
				expect(watch({ ...android, height }).play(...ANDROID_ENTER)).toBe(true);
				expect(watch({ ...android, height }).play(...ANDROID_LETTER, 'down Enter -')).toBe(true);
			}
		});

		it('finds a real keyboard by its code, also with both keyboards on', () => {
			for (const height of [COVERED, FULL]) {
				expect(watch({ ...android, height }).play('down Enter Enter')).toBe(false);
			}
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

		it('is in doubt with the first key of such a keyboard, and says on-screen', () => {
			const { play } = watch(android);
			expect(play(...ANDROID_ENTER)).toBe(true);
			expect(play('up Enter Enter', ...ANDROID_ENTER)).toBe(false);
		});

		it('sees the user go from the real keyboard to the on-screen one', () => {
			const { play, page } = watch(android);
			play(...ANDROID_FORWARDED_LETTER);
			page.visualViewport.height = COVERED;
			expect(play(...ANDROID_ENTER)).toBe(true);
			// `interactive-widget=resizes-content`: the window gets shorter too.
			page.innerHeight = COVERED;
			expect(play('up Enter Enter')).toBe(false);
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
		const laptop = { platform: 'Win32', touch: 10 };
		expect(watch({ ...laptop, height: 90 }).play('down Enter Enter')).toBe(false);
		expect(watch({ ...laptop, frame: true }).play('down Enter Enter')).toBe(false);
	});
});

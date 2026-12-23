/**
 * A cancelable `touchmove` that bubbles. Desktop Firefox has no `TouchEvent` constructor unless
 * touch events are on: it gives a plain `Event` with the same type. The code under test reads
 * only `cancelable` and `preventDefault`, thus the two are equivalent for it. A browser that has
 * a touch screen, as Firefox on Android, takes the real constructor.
 */
export function createTouchMove(): Event {
	const init = { bubbles: true, cancelable: true };
	return typeof TouchEvent === 'function'
		? new TouchEvent('touchmove', init)
		: new Event('touchmove', init);
}

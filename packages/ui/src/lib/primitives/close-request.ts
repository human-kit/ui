import { isAndroid } from '../internal/environment.js';

/**
 * The close requests of Android, its Back button or gesture, through `CloseWatcher`. A browser
 * without it has none of this.
 *
 * No other platform: a desktop has one close request, `Escape`, which the layers answer in
 * `keydown`. A watcher there takes the key from a listener of the application that stops it.
 *
 * The page holds one watcher, for the layer on top. One watcher for each layer is not possible: the
 * platform puts the watchers that a page makes without a user action in one group, and one Back then
 * closes all of them.
 *
 * `Escape` of a keyboard on Android is a close request too. The watcher goes away before the
 * platform acts on the key, thus only the `keydown` listeners answer it, and a native popover
 * gets it. Do not leave out the `Escape` of an IME composition here. The platform takes it for a
 * close request, and a layer would close although its listener leaves the key alone.
 */

export type CloseRequestHandler = (event: Event) => void;

// The DOM types of TypeScript do not have `CloseWatcher` yet.
type Watcher = { onclose: CloseRequestHandler | null; destroy(): void };
declare const CloseWatcher: { new (): Watcher } | undefined;

/**
 * `getHandler` gives the answer of the layer on top, or nothing when the browser keeps Back.
 *
 * Returns the function to call after a change of the layers. For a new layer it makes a new watcher,
 * which goes above what the platform has, such as a native popover.
 */
export function createCloseRequestWatcher(getHandler: () => CloseRequestHandler | undefined) {
	let watcher: Watcher | undefined;
	// No layer changed after the last request. The next Back is for the browser: a page can keep it
	// only once for each user action, and a layer that refuses to close must not hold the user.
	let isSpent = false;
	let isEscapeInFlight = false;

	function disarm() {
		watcher?.destroy();
		watcher = undefined;
	}

	function sync() {
		if (!isAndroid || typeof CloseWatcher === 'undefined') return;
		const isWanted = getHandler() !== undefined;
		// In the capture phase of the window, thus before a listener that stops the key. The browser
		// ignores a listener that is there, thus one call for each change is safe.
		const method = isWanted ? 'addEventListener' : 'removeEventListener';
		window[method]('keydown', handleUserInput, true);
		window[method]('pointerup', handleUserInput, true);
		// Chrome on Android, after a page that is left with a watcher, does not send Back to the
		// watchers of the next page.
		window[method]('pagehide', disarm);
		window[method]('pageshow', sync);
		if (!isWanted || isSpent || isEscapeInFlight) return disarm();
		if (watcher) return;
		watcher = new CloseWatcher();
		watcher.onclose = (event) => {
			watcher = undefined;
			isSpent = true;
			getHandler()?.(event);
		};
	}

	function handleUserInput(event: Event) {
		if ((event as KeyboardEvent).key === 'Escape') {
			isEscapeInFlight = true;
			disarm();
			// A task, not a microtask: a microtask can run before the platform acts on the key.
			setTimeout(() => {
				isEscapeInFlight = false;
				sync();
			});
		} else if (isSpent) {
			isSpent = false;
			sync();
		}
	}

	return (isNewLayer?: boolean) => {
		if (isNewLayer) disarm();
		isSpent = false;
		sync();
	};
}

/**
 * Back of Android in a desktop browser. Import this module before the library, which reads the
 * platform when it loads: without the user agent of Android it holds no `CloseWatcher`.
 */
import { userEvent } from 'vitest/browser';

Object.defineProperty(navigator, 'userAgent', {
	value: 'Mozilla/5.0 (Linux; Android 10; K) Chrome/133.0.0.0 Mobile Safari/537.36'
});

let isBack = false;
// A desktop browser has a close request too, `Escape`, and it goes through the same watchers.
// This listener takes the key before the page sees it, thus the browser acts on it as on Back.
window.addEventListener(
	'keydown',
	(event) => {
		if (isBack) event.stopImmediatePropagation();
	},
	true
);

export async function pressBack() {
	isBack = true;
	await userEvent.keyboard('{Escape}');
	isBack = false;
}

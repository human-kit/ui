import { focusWithModality } from './input-modality.js';

/**
 * Gives the focus to the button of a click. Safari does not do it: the focus goes to the nearest
 * parent that can take it, or to the page, and the keys of the button then do nothing.
 */
export function focusPressed(event: MouseEvent) {
	const button = event.currentTarget as HTMLElement;
	// A click with no press count comes from the keyboard, a screen reader or a script.
	if (event.detail === 0 || button.matches(':focus')) return;
	focusWithModality(button, 'pointer', { preventScroll: true });
}

/**
 * What the rest of the library needs to know about `ariaHideOutside`.
 *
 * To take `inert` from the page makes the browser compute the style of the whole page again, which
 * takes long enough to delay the first frame of an exit animation. So a modal that closes gives the
 * page back after that frame, and until then the page, the trigger included, cannot take the focus.
 *
 * It is apart from the code that hides the page: a popover that is never modal reads it, and must
 * not carry that code.
 */

import { focusWithModality, type InputModality } from './input-modality.js';
import { VersionedSet } from './versioned-collections.svelte.js';

/**
 * The panels that keep the page hidden: the open ones, and the closed ones that did not give it
 * back. The templates of the panels read it.
 */
export const holdingPanels = new VersionedSet<Element>();

/** The closed panels that did not give the page back, with the elements that each one hides. */
export const leavingPanels = new Map<Element, Iterable<Element>>();

/** What waits for the page, such as a return of the focus. */
export const waitingForPage: (() => void)[] = [];

/** Whether this panel must not be `inert` yet: that would drop the focus on the body. */
export function keepsPage(panel: Element | null | undefined): boolean {
	return !!panel && holdingPanels.has(panel);
}

export function isInLeavingPanel(element: Element | null): boolean {
	for (const panel of leavingPanels.keys()) {
		if (panel.contains(element)) return true;
	}
	return false;
}

/** Whether `target` is in a part of the page that a closed modal did not give back yet. */
export function isHeldByLeavingPanel(target: Element): boolean {
	for (const hidden of leavingPanels.values()) {
		for (const element of hidden) {
			if (element.contains(target)) return true;
		}
	}
	return false;
}

// The return of the focus can come after the scroll lock let go of the page, and a `focus()` then
// scrolls to its element. The page stays where the user left it.
function keepScroll(run: () => void): void {
	const { scrollX, scrollY } = window;
	run();
	if (window.scrollX === scrollX && window.scrollY === scrollY) return;
	window.scrollTo({ left: scrollX, top: scrollY, behavior: 'instant' });
}

/**
 * Runs `run` when the page comes back, if `target` cannot take the focus until then. It does not
 * run when something else took the focus in the meantime, such as a modal that opened.
 *
 * @returns Whether `run` waits. When not, the caller goes on.
 */
export function waitForPage(target: Element, run: () => void): boolean {
	if (!isHeldByLeavingPanel(target)) return false;
	const focused = document.activeElement;
	waitingForPage.push(() => {
		const active = document.activeElement;
		if (
			active === focused ||
			!active ||
			active === document.body ||
			isInLeavingPanel(active) ||
			target === active
		) {
			keepScroll(run);
		}
	});
	return true;
}

/**
 * `focusWithModality`, as soon as the page lets `target` take the focus.
 *
 * @returns Whether it waits for the page.
 */
export function focusWhenPageReturns(target: HTMLElement, modality: InputModality): boolean {
	if (waitForPage(target, () => focusWhenPageReturns(target, modality))) return true;
	focusWithModality(target, modality);
	return false;
}

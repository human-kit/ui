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

import { createSubscriber } from 'svelte/reactivity';
import { focusWithModality, type InputModality } from './input-modality.js';

// The panels that keep the page hidden: the open ones, and the closed ones that did not give it
// back. No rune here: `primitives` must load in plain Node, with no compiler.
const holdingPanels = new Set<Element>();
let changed: (() => void) | undefined;
const trackHoldingPanels = /* @__PURE__ */ createSubscriber((update) => {
	changed = update;
});

/** The closed panels that did not give the page back, with the elements that each one hides. */
export const leavingPanels = new Map<Element, Iterable<Element>>();

/** What waits for the page, such as a return of the focus. It runs from the end to the start. */
export const waitingForPage: (() => void)[] = [];

/**
 * Whether this panel must not be `inert` yet: that would drop the focus on the body. The templates
 * of the panels run again when it changes.
 */
export function keepsPage(panel: Element | null | undefined): boolean {
	trackHoldingPanels();
	return !!panel && holdingPanels.has(panel);
}

export function holdPanel(panel: Element, holds: boolean): void {
	if (holds) holdingPanels.add(panel);
	else holdingPanels.delete(panel);
	changed?.();
}

let releaseNow: (() => void) | undefined;

/** The code that hides the page tells how to give it back with no more wait. */
export function setReleaseNow(release: () => void): void {
	releaseNow = release;
}

/**
 * Call before a closed panel leaves the document. When a return of the focus waits for the page, a
 * panel that did not give it back yet does it now: the focus goes on from the panel, not from the
 * body. With no return in the wait, the release would only blur the panel, thus it stays as it is.
 */
export function releaseBeforeRemoval(panel: Element): void {
	if (waitingForPage.length > 0 && leavingPanels.has(panel)) releaseNow?.();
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
	// The elements of a shadow root are in the page with its host.
	const { host } = target.getRootNode() as ShadowRoot;
	return !!host && isHeldByLeavingPanel(host);
}

/**
 * Runs `run` when the page comes back, if `target` cannot take the focus until then. It does not
 * run when something else took the focus in the meantime, such as a modal that opened.
 *
 * Of the returns that wait, the newest one wins. A `fallback`, such as the return of a focus trap,
 * runs after all of them, and only if none moved the focus.
 *
 * @returns Whether `run` waits. When not, the caller goes on.
 */
export function waitForPage(target: Element, run: () => void, fallback = false): boolean {
	if (!isHeldByLeavingPanel(target)) return false;
	const focused = document.activeElement;
	const step = () => {
		const active = document.activeElement;
		if (
			active === focused ||
			!active ||
			active === document.body ||
			isInLeavingPanel(active) ||
			target === active
		) {
			run();
		}
	};
	if (fallback) waitingForPage.unshift(step);
	else waitingForPage.push(step);
	return true;
}

/**
 * `focusWithModality`, as soon as the page lets `target` take the focus. A return that waits does
 * not scroll: the scroll lock let go of the page by then, and the page stays where the user left it.
 *
 * @returns Whether it waits for the page.
 */
export function focusWhenPageReturns(
	target: HTMLElement,
	modality: InputModality,
	options?: FocusOptions
): boolean {
	const later = () => focusWhenPageReturns(target, modality, { preventScroll: true });
	if (waitForPage(target, later)) return true;
	focusWithModality(target, modality, options);
	return false;
}

/**
 * Hides all elements in the DOM tree outside of the given targets from screen readers
 * and makes them inert. Based on React Aria's ariaHideOutside implementation.
 *
 * This works by walking the DOM from the body and marking all siblings
 * of ancestors of the target elements as inert. While active, a MutationObserver
 * hides nodes appended to the body afterwards (portalled content, toasts), with
 * two exemptions (see `EXEMPT_SELECTOR`).
 */

import { HIDE_OUTSIDE_EXEMPT_ATTRIBUTE, TOP_LAYER_SELECTOR } from './click-outside.js';
import {
	holdPanel,
	isHeldByLeavingPanel,
	leavingPanels,
	setReleaseNow,
	waitingForPage
} from './page-release.js';

/**
 * Live regions are exempt from hiding ENTIRELY (neither `aria-hidden` nor `inert` is applied,
 * and their subtree is left untouched): `aria-hidden` would silence their announcements, and
 * `inert` would block interacting with e.g. a toast's dismiss button. The trade-off — a live
 * region staying reachable behind a modal — is intentional: status/alert content is transient
 * and announcing it is the whole point.
 */
const LIVE_REGION_SELECTOR = `[aria-live], [role="status"], [role="alert"], [role="log"], [${HIDE_OUTSIDE_EXEMPT_ATTRIBUTE}]`;

/**
 * A tooltip portalled while a modal is open describes a control inside the modal: `aria-hidden`
 * would cut it from the accessible description, and `inert` would block the pointer from
 * reaching an interactive tooltip. It is not in `TOP_LAYER_SELECTOR`: a click on a tooltip must
 * still dismiss the popover under it.
 */
const TOOLTIP_SELECTOR = '[role="tooltip"], [data-tooltip-content]';

/**
 * The wrapper every `Portal` renders. Each floating surface of the library (popover, list,
 * menu, calendar, tooltip, dialog) goes through a Portal, so a portal that is in the document
 * after a modal was opened from inside it, and sits above it. This is the exemption that does
 * not depend on a role or on an attribute of the surface: a role or an attribute can change,
 * the Portal cannot be skipped.
 */
export const PORTAL_SELECTOR = '[data-hk-portal]';

/**
 * Elements the MutationObserver must never hide when they appear while a modal is active:
 * - top layers (dialog/popover/menu — the shared `TOP_LAYER_SELECTOR` from click-outside):
 *   portals append in mount order, so a surface added while this hide is active is stacked
 *   ABOVE the modal (it was spawned from within it) and must stay accessible. Its own modality
 *   handling hides what's below it. Surfaces already present when the hide activates are
 *   still hidden by the initial walk (they sit below the new modal).
 * - tooltips (see `TOOLTIP_SELECTOR`).
 * - live regions (see `LIVE_REGION_SELECTOR`).
 */
const SURFACE_SELECTOR = `${PORTAL_SELECTOR}, ${TOP_LAYER_SELECTOR}, ${TOOLTIP_SELECTOR}`;
const EXEMPT_SELECTOR = `${PORTAL_SELECTOR}, ${TOP_LAYER_SELECTOR}, ${TOOLTIP_SELECTOR}, ${LIVE_REGION_SELECTOR}`;

interface HideOutsideResult {
	/** Call this to restore the original state */
	restore: () => void;
	/** The elements that this call hides. */
	hidden: Iterable<Element>;
}

type HiddenElementState = {
	count: number;
	hadInert: boolean;
	ariaHidden: string | null;
};

/**
 * Global hidden state tracker.
 * Allows multiple overlapping hideOutside calls without restoring too early.
 */
const hiddenState = new Map<Element, HiddenElementState>();

function hideElement(element: Element): void {
	const existing = hiddenState.get(element);

	if (existing) {
		existing.count += 1;
		hiddenState.set(element, existing);
	} else {
		hiddenState.set(element, {
			count: 1,
			hadInert: element.hasAttribute('inert'),
			ariaHidden: element.getAttribute('aria-hidden')
		});
	}

	element.setAttribute('inert', '');
	element.setAttribute('aria-hidden', 'true');
}

function restoreElement(element: Element): void {
	const existing = hiddenState.get(element);
	if (!existing) return;

	if (existing.count > 1) {
		existing.count -= 1;
		hiddenState.set(element, existing);
		return;
	}

	if (!existing.hadInert) {
		element.removeAttribute('inert');
	} else {
		element.setAttribute('inert', '');
	}

	if (existing.ariaHidden === null) {
		element.removeAttribute('aria-hidden');
	} else {
		element.setAttribute('aria-hidden', existing.ariaHidden);
	}

	hiddenState.delete(element);
}

/**
 * Hides all content outside of the target elements from assistive technologies
 * and makes it non-interactive.
 *
 * @example
 * ```typescript
 * const { restore } = hideOutside([popoverRef]);
 * // Later, when popover closes:
 * restore();
 * ```
 */
export function hideOutside(targets: HTMLElement[]): HideOutsideResult {
	const affectedElements = new Set<Element>();

	const targetSet = new Set<Element>(targets);

	const targetAncestors = new Set<Element>();
	for (const target of targets) {
		let current: Element | null = target.parentElement;
		while (current) {
			targetAncestors.add(current);
			current = current.parentElement;
		}
	}

	function followsTarget(element: Element): boolean {
		return targets.some(
			(target) => (target.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
		);
	}

	function hasExemptSurface(element: Element): boolean {
		return element.matches(SURFACE_SELECTOR) || element.querySelector(SURFACE_SELECTOR) !== null;
	}

	function walk(root: Element): void {
		const children = root.children;
		for (let i = 0; i < children.length; i++) {
			const child = children[i];

			const tagName = child.tagName;
			if (tagName === 'SCRIPT' || tagName === 'STYLE' || tagName === 'LINK') {
				continue;
			}

			if (targetSet.has(child)) {
				continue;
			}

			// Live regions are skipped entirely (see LIVE_REGION_SELECTOR). Note that top layers
			// already present at activation are NOT exempt here: they sit BELOW the new modal
			// (portals append in mount order), so hiding them is intentional — e.g. a nested
			// dialog must hide its parent dialog.
			if (child.matches(LIVE_REGION_SELECTOR)) {
				continue;
			}

			// A top layer that follows a target in the document was portalled after the modal
			// mounted, thus it is stacked above it: opened from inside it, in the frame between the
			// open and this walk (an input that opens its list on focus). The mutation observer
			// leaves it alone for the same reason, so the walk must too.
			if (followsTarget(child) && hasExemptSurface(child)) {
				processAddedElement(child);
				continue;
			}

			if (targetAncestors.has(child) || child.querySelector(LIVE_REGION_SELECTOR) !== null) {
				// Recurse instead of hiding wholesale, so targets / live regions inside stay visible.
				walk(child);
			} else {
				hideElement(child);
				affectedElements.add(child);
			}
		}
	}

	/** Whether an ancestor was already hidden by THIS call (inert/aria-hidden are inherited). */
	function hasHiddenAncestor(element: Element): boolean {
		let current: Element | null = element.parentElement;
		while (current) {
			if (affectedElements.has(current)) return true;
			current = current.parentElement;
		}
		return false;
	}

	/** Applies the walk() rules — plus the top-layer exemption — to a node added while active. */
	function processAddedElement(element: Element): void {
		const tagName = element.tagName;
		if (tagName === 'SCRIPT' || tagName === 'STYLE' || tagName === 'LINK') return;
		// A move is also an addition: to hide the element again would add a count that the restore
		// does not take back.
		if (targetSet.has(element) || affectedElements.has(element)) return;
		// Top layers portalled while this hide is active are stacked above the modal; live
		// regions must keep announcing. Both stay untouched (see EXEMPT_SELECTOR).
		if (element.matches(EXEMPT_SELECTOR)) return;
		if (targetAncestors.has(element) || element.querySelector(EXEMPT_SELECTOR) !== null) {
			// Contains something exempt (or a target re-parented into it): recurse so only the
			// non-exempt children are hidden.
			const children = element.children;
			for (let i = 0; i < children.length; i++) {
				processAddedElement(children[i]);
			}
			return;
		}
		hideElement(element);
		affectedElements.add(element);
	}

	if (document.body) {
		walk(document.body);
	}

	// Content mounted while the modal is open (toasts, portals appended to <body>) must be
	// hidden too, or it stays reachable by screen readers behind the modal.
	const observer = new MutationObserver((mutations) => {
		for (const mutation of mutations) {
			for (const node of mutation.addedNodes) {
				if (!(node instanceof Element) || !node.isConnected) continue;
				// Covered by an ancestor this call already hid.
				if (hasHiddenAncestor(node)) continue;
				const parent = node.parentElement;
				if (
					parent &&
					// Added inside a target: it's part of the modal itself.
					(targets.some((target) => target === parent || target.contains(parent)) ||
						// Added inside an exempt surface (a top layer or live region we left alone).
						parent.closest(EXEMPT_SELECTOR) !== null)
				) {
					// The app can move an element of the page there, which this call hid.
					if (affectedElements.delete(node)) restoreElement(node);
					continue;
				}
				processAddedElement(node);
			}
		}
	});
	if (document.body) {
		observer.observe(document.body, { childList: true, subtree: true });
	}

	let restored = false;

	return {
		hidden: affectedElements,
		restore(): void {
			if (restored) return;
			restored = true;
			observer.disconnect();
			affectedElements.forEach((element) => {
				restoreElement(element);
			});
			affectedElements.clear();
		}
	};
}

/**
 * Runs `run` in the frame after the next one, thus with that one on the screen. Returns the cancel.
 * Only frames, as the fake timers of a test often leave them alone.
 */
function afterPaint(run: () => void): () => void {
	let frame = requestAnimationFrame(() => {
		frame = requestAnimationFrame(run);
	});
	return () => cancelAnimationFrame(frame);
}

/** A hidden tab paints no frame, and the page must not stay `inert` there. */
const NO_FRAME_TIMEOUT_MS = 500;

type PendingRelease = { hide: HideOutsideResult; cancel: () => void };

/** The closed modals that did not give the page back. They do it together, in one style pass. */
const pendingReleases = new Map<HTMLElement, PendingRelease>();

/** The `focus` that `focusAfterRelease` stands in for, while it does. */
let nativeFocus: HTMLElement['focus'] | undefined;

// Code of the app can move the focus to the page right after a close, for example after a
// `tick()`. It must not fail because the page is not back yet: the page comes back first.
function focusAfterRelease(this: HTMLElement, options?: FocusOptions): void {
	// Read first: the release puts the method back and forgets it.
	const focus = nativeFocus!;
	if (isHeldByLeavingPanel(this)) releaseNow();
	focus.call(this, options);
}

function watchPage(): void {
	window.addEventListener('keydown', releaseNow, true);
	window.addEventListener('pointerdown', releaseNow, true);
	// Still set when a library wrapped `focus` after this one: the wrapper is in the chain.
	if (nativeFocus) return;
	nativeFocus = HTMLElement.prototype.focus;
	HTMLElement.prototype.focus = focusAfterRelease;
}

function unwatchPage(): void {
	window.removeEventListener('keydown', releaseNow, true);
	window.removeEventListener('pointerdown', releaseNow, true);
	if (HTMLElement.prototype.focus !== focusAfterRelease) return;
	HTMLElement.prototype.focus = nativeFocus!;
	nativeFocus = undefined;
}

/** Restores the page of each closed modal. Returns their panels, for `finishRelease`. */
function givePageBack(): HTMLElement[] {
	const panels = [...pendingReleases.keys()];
	for (const [panel, release] of pendingReleases) {
		release.cancel();
		release.hide.restore();
		leavingPanels.set(panel, []);
	}
	pendingReleases.clear();
	unwatchPage();
	return panels;
}

/** Returns the focus, and only then lets the templates make the closed panels `inert`. */
function finishRelease(panels: HTMLElement[]): void {
	for (const run of waitingForPage.splice(0).reverse()) run();
	for (const panel of panels) {
		// One of the calls above can open and close it again.
		if (pendingReleases.has(panel)) continue;
		leavingPanels.delete(panel);
		releasePanelFocus(panel);
		holdPanel(panel, false);
	}
}

// Also for a key, such as `Tab`, and for a press that come before the frame.
function releaseNow(): void {
	if (pendingReleases.size > 0) finishRelease(givePageBack());
}

// A panel that closed cannot keep the focus. Its template waits with `inert` and `aria-hidden`.
function releasePanelFocus(panel: HTMLElement): void {
	if (panel.getAttribute('data-state') !== 'closed') return;
	const active = document.activeElement;
	if (active instanceof HTMLElement && panel.contains(active)) active.blur();
}

/**
 * Svelte action that hides all content outside of the element.
 *
 * The page changes after a painted frame, both ways: the change of `inert` computes the style of
 * the whole page again, and that must not delay the first frame of the enter or of the exit.
 *
 * @example
 * ```svelte
 * <div use:ariaHideOutside={enabled}>
 *   Modal content
 * </div>
 * ```
 */
export function ariaHideOutside(node: HTMLElement, enabled: boolean = true) {
	let result: HideOutsideResult | null = null;
	let cancelActivation: (() => void) | undefined;

	function activate(): void {
		// A cancel of the step still in flight: a rapid enable → disable → enable sequence used to
		// let a stale one run after deactivation and leave the whole page inert.
		cancelActivation?.();
		const pending = pendingReleases.get(node);
		if (pending) {
			// Open again before the page came back: it stays hidden, with no style to compute.
			pending.cancel();
			pendingReleases.delete(node);
			leavingPanels.delete(node);
			if (pendingReleases.size === 0) unwatchPage();
			result = pending.hide;
			return;
		}
		cancelActivation = afterPaint(() => {
			if (!node.isConnected) return;
			result?.restore();
			result = hideOutside([node]);
			holdPanel(node, true);
		});
	}

	function deactivate(): void {
		cancelActivation?.();
		if (!result) return;
		let cancelFrame: (() => void) | undefined;
		let timer: number | undefined;
		if (document.visibilityState === 'hidden') {
			queueMicrotask(releaseNow);
		} else {
			cancelFrame = afterPaint(releaseNow);
			timer = window.setTimeout(releaseNow, NO_FRAME_TIMEOUT_MS);
		}
		pendingReleases.set(node, {
			hide: result,
			cancel: () => {
				cancelFrame?.();
				window.clearTimeout(timer);
			}
		});
		leavingPanels.set(node, result.hidden);
		setReleaseNow(releaseNow);
		result = null;
		watchPage();
	}

	if (enabled) {
		activate();
	}

	return {
		update(newEnabled: boolean): void {
			if (newEnabled && !enabled) {
				activate();
			} else if (!newEnabled && enabled) {
				deactivate();
			}
			enabled = newEnabled;
		},
		destroy(): void {
			// After a close, the panel is gone and no frame is left to wait for. A microtask and not
			// now: the returns of the focus that the teardown queued come first, and wait with the rest.
			if (pendingReleases.has(node)) {
				queueMicrotask(releaseNow);
				return;
			}
			// An open panel that goes away gives the page back now. The focus moves after the teardown.
			deactivate();
			if (!pendingReleases.has(node)) return;
			const panels = givePageBack();
			queueMicrotask(() => finishRelease(panels));
		}
	};
}

import { createSubscriber } from 'svelte/reactivity';

/**
 * Returns whether the element is rendered in a right-to-left context.
 *
 * Used to invert physical ArrowLeft/ArrowRight keyboard mappings (and
 * physical inline offsets) so horizontal navigation follows the visual
 * direction under `dir="rtl"`, per the WAI-ARIA APG.
 */
export function isRtl(element: Element | null | undefined): boolean {
	if (!element) return false;
	return getComputedStyle(element).direction === 'rtl';
}

/**
 * Makes the effect or the `$derived` that calls it run again when a `dir` in the page changes. One
 * observer serves all of them. Elsewhere, and on the server, it does nothing.
 */
export const trackDirection = /* @__PURE__ */ createSubscriber((update) => {
	const observer = new MutationObserver(update);
	observer.observe(document, { subtree: true, attributeFilter: ['dir'] });
	return () => observer.disconnect();
});

/**
 * `isRtl` for what is painted: it follows a `dir` that changes later. The element must be in the
 * page at the first read. One that is not there yet has no direction, and nothing reads it again.
 *
 * Read it in a `$derived`, not directly in an effect. An effect that changes text inside an element
 * with `dir` makes Svelte write that `dir` again, and the effect then runs again without end.
 */
export function followRtl(element: Element | null | undefined): boolean {
	trackDirection();
	return isRtl(element);
}

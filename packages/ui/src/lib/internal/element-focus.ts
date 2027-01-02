/**
 * The element with the focus in the tree of `element`. The `document` of the module is the wrong
 * one for an element in an iframe, and in a shadow root it gives only the host of that root.
 */
export function getActiveElement(element: Element): HTMLElement | null {
	return (element.getRootNode() as Document | ShadowRoot).activeElement as HTMLElement | null;
}

/** The descendant of `element` that has the focus, and not `element` itself. */
export function getFocusedDescendant(element: Element | null | undefined): HTMLElement | null {
	const active = element ? getActiveElement(element) : null;
	return active && active !== element && element!.contains(active) ? active : null;
}

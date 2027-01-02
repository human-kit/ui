const FOCUSABLE =
	'a[href],button,input:not([type=hidden]),select,textarea,[tabindex],[contenteditable=true]';

const canFocus = (element: Element) =>
	element.matches(FOCUSABLE) &&
	!element.matches(':disabled') &&
	element.getAttribute('tabindex') !== '-1';

/** The element with the id of the control, also in a shadow root or in another document. */
export function controlOf(root: HTMLElement | null, controlId: string): HTMLElement | null {
	// The root of an element that is not in the page has no such function.
	return (root?.getRootNode() as Document | undefined)?.getElementById?.(controlId) ?? null;
}

/** Whether a `for` can point at the element: a group or an editor takes no label that way. */
export function isLabelable(element: HTMLElement | null): boolean {
	if (!element) return false;
	const { labels, constructor } = element as HTMLInputElement;
	return !!labels || !!(constructor as { formAssociated?: boolean }).formAssociated;
}

/** Moves the focus to the control of a field: to the element with the id, or to the first one in it. */
export function focusFieldControl(root: HTMLElement, controlId: string): void {
	const control = controlOf(root, controlId);
	const candidates = [
		...(control ? [control, ...control.querySelectorAll<HTMLElement>(FOCUSABLE)] : []),
		...root.querySelectorAll<HTMLElement>(FOCUSABLE)
	];
	candidates.find(canFocus)?.focus();
}

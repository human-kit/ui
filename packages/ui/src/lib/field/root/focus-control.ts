const FOCUSABLE =
	'a[href],button,input:not([type=hidden]),select,textarea,[tabindex],[contenteditable=true]';

const canFocus = (element: Element) =>
	element.matches(FOCUSABLE) &&
	!element.matches(':disabled') &&
	element.getAttribute('tabindex') !== '-1';

/** Whether a `for` can point at the element: a group or an editor takes no label that way. */
export function isLabelable(element: HTMLElement | null): boolean {
	if (!element) return false;
	const { labels, constructor } = element as HTMLInputElement;
	return !!labels || !!(constructor as { formAssociated?: boolean }).formAssociated;
}

/** Moves the focus to the control of a field: to the element with the id, or to the first one in it. */
export function focusFieldControl(root: HTMLElement, controlId: string): void {
	const control = root.ownerDocument.getElementById(controlId);
	const candidates = [
		...(control ? [control, ...control.querySelectorAll<HTMLElement>(FOCUSABLE)] : []),
		...root.querySelectorAll<HTMLElement>(FOCUSABLE)
	];
	candidates.find(canFocus)?.focus();
}

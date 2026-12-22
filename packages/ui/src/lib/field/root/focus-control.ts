const FOCUSABLE =
	'a[href],button,input:not([type=hidden]),select,textarea,[tabindex],[contenteditable=true]';

const canFocus = (element: Element) =>
	element.matches(FOCUSABLE) &&
	!element.matches(':disabled') &&
	element.getAttribute('tabindex') !== '-1';

/** Moves the focus to the control of a field: to the element with the id, or to the first one in it. */
export function focusFieldControl(root: HTMLElement, controlId: string): void {
	const control = root.ownerDocument.getElementById(controlId);
	const candidates = [
		...(control ? [control, ...control.querySelectorAll<HTMLElement>(FOCUSABLE)] : []),
		...root.querySelectorAll<HTMLElement>(FOCUSABLE)
	];
	candidates.find(canFocus)?.focus();
}

/** Whether the target is a control that the application put in a cell of a group row or of a total row. */
export function ownControl(target: Element, cell: Element) {
	const control = target.closest(
		'a[href],button,input,select,textarea,label,summary,[contenteditable],[role=button],[role=switch],[role=menuitem]'
	);
	return !!control && control !== cell && cell.contains(control);
}

// What an item shows only of its drag, its focus or its press. A copy with these looks like the
// placeholder, or like an item that moves by itself.
const STATE = [
	'data-dragging',
	'data-placeholder',
	'data-shifted',
	'data-focused',
	'data-focus-visible',
	'data-pressed',
	'data-drop-position',
	'data-over',
	'data-drop-target'
];

// An id twice in the document breaks a `label`, and a radio with the name of a radio of the item
// takes its check.
const DROPPED = ['id', 'name', 'tabindex', 'autofocus', ...STATE];

// The text styles that the copy would else take from the root and not from the list.
const INHERITED = [
	'font-family',
	'font-size',
	'font-style',
	'font-weight',
	'line-height',
	'letter-spacing',
	'text-align',
	'color',
	'direction'
];

/**
 * Puts a copy of an item in `node`: the same markup and classes at the size of the item, with
 * its scroll positions.
 */
export function copyItem(node: HTMLElement, source: HTMLElement | null) {
	const parent = source?.parentElement;
	if (!source || !parent) return;
	const inherited = getComputedStyle(parent);
	for (const name of INHERITED) node.style.setProperty(name, inherited.getPropertyValue(name));
	const copy = source.cloneNode(true) as HTMLElement;
	const originals = [source, ...source.querySelectorAll<HTMLElement>('*')];
	const copies = [copy, ...copy.querySelectorAll<HTMLElement>('*')];
	for (const element of copies) for (const name of DROPPED) element.removeAttribute(name);
	copy.style.removeProperty('--sortable-drag-x');
	copy.style.removeProperty('--sortable-drag-y');
	Object.assign(copy.style, {
		width: '100%',
		height: '100%',
		margin: '0',
		inset: 'auto',
		boxSizing: 'border-box'
	});
	// For the look of the lifted item, on the copy only: not on the items inside it.
	copy.setAttribute('data-sortable-copy', 'true');
	node.append(copy);
	// A clone starts at the top, and a canvas of a clone is blank.
	originals.forEach((original, index) => {
		const twin = copies[index];
		if (original.scrollTop) twin.scrollTop = original.scrollTop;
		if (original.scrollLeft) twin.scrollLeft = original.scrollLeft;
		if (original instanceof HTMLCanvasElement) {
			(twin as HTMLCanvasElement).getContext('2d')?.drawImage(original, 0, 0);
		}
	});
}

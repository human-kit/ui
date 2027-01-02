/**
 * The position of a character offset in a native `<input>` or `<textarea>`.
 *
 * A native field has no API for the rect of its caret. The mirror technique copies the styles
 * that change the layout of the text into a hidden `div`, puts the text before the offset in it,
 * and measures a marker at the end of that text. The text after the offset follows the marker,
 * thus a word that wraps in the field also wraps in the mirror.
 */

/** The styles that change where the text of a field goes. */
export const MIRROR_PROPERTIES = [
	'direction',
	'boxSizing',
	'width',
	'height',
	'overflowX',
	'overflowY',
	'borderTopWidth',
	'borderRightWidth',
	'borderBottomWidth',
	'borderLeftWidth',
	'borderStyle',
	'paddingTop',
	'paddingRight',
	'paddingBottom',
	'paddingLeft',
	'fontStyle',
	'fontVariant',
	'fontWeight',
	'fontStretch',
	'fontSize',
	'fontSizeAdjust',
	'lineHeight',
	'fontFamily',
	'fontFeatureSettings',
	'fontKerning',
	'textAlign',
	'textTransform',
	'textIndent',
	'letterSpacing',
	'wordSpacing',
	'tabSize',
	'wordBreak',
	'overflowWrap'
] as const;

/** A position in the coordinates of the border box of the field, before its scroll. */
export type CaretCoordinates = { top: number; left: number; height: number };

type TextField = HTMLInputElement | HTMLTextAreaElement;

/**
 * Adds to the padding of a mirror the room that a scrollbar, or its gutter, takes from the text of
 * a textarea. Some right-to-left fields have it on the left. An input has none, and Chrome and
 * Firefox leave its padding out of `clientWidth`: the same sum would count the padding as a
 * scrollbar.
 */
export function padForScrollbar(
	field: TextField,
	computed: CSSStyleDeclaration,
	style: CSSStyleDeclaration
): void {
	if (field.nodeName === 'INPUT') return;
	const borderLeft = parseFloat(computed.borderLeftWidth) || 0;
	const borderRight = parseFloat(computed.borderRightWidth) || 0;
	const room = field.offsetWidth - field.clientWidth - borderLeft - borderRight;
	// `offsetWidth` and `clientWidth` are whole pixels: less than one pixel is their rounding.
	if (room < 1) return;
	const beforeText = field.clientLeft - borderLeft;
	const left = beforeText < 1 ? 0 : Math.min(beforeText, room);
	style.paddingLeft = `${(parseFloat(computed.paddingLeft) || 0) + left}px`;
	style.paddingRight = `${(parseFloat(computed.paddingRight) || 0) + room - left}px`;
}

/** Measures where `offset` is in the field. Gives null on a server. */
export function measureCaret(field: TextField, offset: number): CaretCoordinates | null {
	if (typeof document === 'undefined') return null;
	const isInput = field.nodeName === 'INPUT';
	const computed = getComputedStyle(field);
	const mirror = document.createElement('div');
	const style = mirror.style;

	for (const property of MIRROR_PROPERTIES) {
		style[property] = computed[property];
	}
	style.position = 'absolute';
	style.visibility = 'hidden';
	style.top = '0';
	style.left = '-9999px';
	style.overflow = 'hidden';
	padForScrollbar(field, computed, style);
	style.whiteSpace = isInput ? 'pre' : 'pre-wrap';
	if (!isInput)
		style.overflowWrap = computed.overflowWrap === 'normal' ? 'break-word' : computed.overflowWrap;
	style.height = isInput ? computed.height : 'auto';

	const value = field.value;
	mirror.textContent = value.slice(0, offset);
	const marker = document.createElement('span');
	// A word joiner: no width and no line break opportunity, thus the wrap stays the same.
	marker.textContent = '\u2060';
	mirror.appendChild(marker);
	mirror.appendChild(document.createTextNode(value.slice(offset) || ' '));
	document.body.appendChild(mirror);

	// The offsets of the marker start inside the border of the mirror.
	const borderTop = parseFloat(computed.borderTopWidth) || 0;
	const borderLeft = parseFloat(computed.borderLeftWidth) || 0;
	const lineHeight = marker.offsetHeight;
	// The text of an input sits in the middle of its content box.
	const top = isInput
		? borderTop + (field.clientHeight - lineHeight) / 2
		: borderTop + marker.offsetTop;
	const coordinates = { top, left: borderLeft + marker.offsetLeft, height: lineHeight };
	mirror.remove();
	return coordinates;
}

/** The rect of `offset` in the viewport, with the scroll of the field. */
export function caretRectInViewport(field: TextField, coordinates: CaretCoordinates): DOMRect {
	const box = field.getBoundingClientRect();
	return new DOMRect(
		box.left + coordinates.left - field.scrollLeft,
		box.top + coordinates.top - field.scrollTop,
		0,
		coordinates.height
	);
}

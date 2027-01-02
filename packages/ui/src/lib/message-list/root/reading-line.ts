/**
 * The line that the user reads at the top edge of the viewport, as a point of a row: an element,
 * or a character of a text.
 *
 * The list cannot leave this to the scroll anchoring of the browser: older versions of Safari
 * have none, and no browser keeps the line when the text wraps again.
 */
export type ReadingLine = { row: Element; node: Element | Text; offset: number };

/** The box of an element, or of the characters of a text from `offset` to `end`. */
function rectOf(node: Element | Text, offset: number, end = offset + 1): DOMRect {
	if (node instanceof Element) return node.getBoundingClientRect();
	const range = node.ownerDocument.createRange();
	range.setStart(node, Math.min(offset, node.length - 1));
	range.setEnd(node, Math.min(end, node.length));
	return range.getBoundingClientRect();
}

/** The first character of a text whose line ends below `top`. */
function characterAt(text: Text, top: number): number {
	let from = 0;
	let to = text.length - 1;
	while (from < to) {
		const middle = (from + to) >> 1;
		// A space that the browser collapsed has no box: the next character answers for it.
		let next = middle;
		let rect = rectOf(text, next);
		while (!rect.height && next < to) rect = rectOf(text, ++next);
		if (rect.height && rect.bottom <= top + 1) from = next + 1;
		else to = middle;
	}
	return from;
}

/** The deepest point of `element` that is at `top`, or starts below it. */
function search(row: Element, element: Element, top: number): ReadingLine | null {
	for (const node of element.childNodes) {
		if (node instanceof Text) {
			if (!node.data.trim()) continue;
			if (rectOf(node, 0, node.length).bottom <= top + 1) continue;
			return { row, node, offset: characterAt(node, top) };
		}
		if (!(node instanceof Element)) continue;
		const rect = node.getBoundingClientRect();
		if (rect.height && rect.bottom <= top + 1) continue;
		const style = getComputedStyle(node);
		if (!rect.height) {
			const found = style.display === 'contents' && search(row, node, top);
			if (found) return found;
			continue;
		}
		// A sticky date or a floating control does not move with the text.
		if (style.position !== 'static' && style.position !== 'relative') continue;
		const found = { row, node, offset: 0 };
		// The content of a scroller has a position of its own.
		if (rect.top >= top || /auto|scroll/.test(style.overflowY)) return found;
		return search(row, node, top) ?? found;
	}
	return null;
}

/**
 * The line of `row` at `top`, or `null` when the row starts below it.
 *
 * `last` stays while it is on that line. A new pick after each change would take the first
 * character of the line, and after some turns of a phone the place would be lines away.
 */
export function findReadingLine(
	row: Element,
	top: number,
	last: ReadingLine | null
): ReadingLine | null {
	if (row.getBoundingClientRect().top >= top) return null;
	if (last?.row === row && heightBelow(last) !== null) {
		const rect = rectOf(last.node, last.offset);
		if (rect.top <= top + 1 && rect.bottom > top + 1) return last;
	}
	return search(row, row, top);
}

/** The height of the row from the line to its end, or `null` when the line left the page. */
export function heightBelow({ row, node, offset }: ReadingLine): number | null {
	if (!node.isConnected || !row.contains(node) || (node instanceof Text && !node.length)) {
		return null;
	}
	const rect = rectOf(node, offset);
	return rect.height ? row.getBoundingClientRect().bottom - rect.top : null;
}

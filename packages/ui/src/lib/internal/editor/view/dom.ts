import { descOf } from './desc.js';
export type DOMNode = InstanceType<typeof window.Node>;
export type DOMSelection = InstanceType<typeof window.Selection>;
export type DOMSelectionRange = {
	focusNode: DOMNode | null;
	focusOffset: number;
	anchorNode: DOMNode | null;
	anchorOffset: number;
};

export const domIndex = function (node: Node) {
	for (let index = 0; ; index++) {
		node = node.previousSibling!;
		if (!node) return index;
	}
};

export function parentNode(node: Node): Node | null {
	const parent = (node as HTMLSlotElement).assignedSlot || node.parentNode;
	return parent && parent.nodeType == 11 ? (parent as ShadowRoot).host : parent;
}

let reusedRange: Range | null = null;

// Note that this will always return the same range, because DOM range
// objects are every expensive, and keep slowing down subsequent DOM
// updates, for some reason.
export function textRange(node: Text, from?: number, to?: number) {
	const range = reusedRange || (reusedRange = document.createRange());
	range.setEnd(node, to == null ? node.nodeValue!.length : to);
	range.setStart(node, from || 0);
	return range;
}

export function clearReusedRange() {
	reusedRange = null;
}

// Scans forward and backward through DOM positions equivalent to the
// given one to see if the two are in the same place (i.e. after a
// text node vs at the end of that text node)
export function isEquivalentPosition(
	node: Node,
	off: number,
	targetNode: Node | null,
	targetOff: number
) {
	return (
		targetNode &&
		(scanFor(node, off, targetNode, targetOff, -1) || scanFor(node, off, targetNode, targetOff, 1))
	);
}

const atomElements = /^(img|br|input|textarea|hr)$/i;

function scanFor(node: Node, off: number, targetNode: Node, targetOff: number, dir: number) {
	for (;;) {
		if (node == targetNode && off == targetOff) return true;
		if (off == (dir < 0 ? 0 : nodeSize(node))) {
			const parent = node.parentNode;
			if (
				!parent ||
				!isElt(parent) ||
				(isElt(node) && hasNodeDesc(node)) ||
				atomElements.test(node.nodeName) ||
				(node as HTMLElement).contentEditable == 'false'
			)
				return false;
			off = domIndex(node) + (dir < 0 ? 0 : 1);
			node = parent;
		} else if (isElt(node)) {
			const child = node.childNodes[off + (dir < 0 ? -1 : 0)];
			if (isElt(child) && child.contentEditable == 'false') {
				if (descOf(child)?.ignoreForSelection) off += dir;
				else return false;
			} else if ((isElt(child) && hasNodeDesc(child)) || atomElements.test(child.nodeName)) {
				return false;
			} else {
				node = child;
				off = dir < 0 ? nodeSize(node) : 0;
			}
		} else {
			return false;
		}
	}
}

export function nodeSize(node: Node) {
	return node.nodeType == 3 ? node.nodeValue!.length : node.childNodes.length;
}

export function isElt(node: Node): node is HTMLElement {
	return node.nodeType == 1;
}
export function isText(node: Node): node is Text {
	return node.nodeType == 3;
}

export function contains(parent: Node, child: Node | null) {
	return child ? parent.contains(isElt(child) ? child : child.parentNode) : false;
}

export function textNodeBefore(node: Node, offset: number) {
	for (;;) {
		if (isText(node) && offset) return node;
		if (isElt(node) && offset > 0) {
			if ((node as HTMLElement).contentEditable == 'false') return null;
			node = node.childNodes[offset - 1];
			offset = nodeSize(node);
		} else if (node.parentNode && !hasNodeDesc(node, true)) {
			offset = domIndex(node);
			node = node.parentNode;
		} else {
			return null;
		}
	}
}

export function textNodeAfter(node: Node, offset: number) {
	for (;;) {
		if (isText(node) && offset < node.nodeValue!.length) return node as Text;
		if (isElt(node) && offset < node.childNodes.length) {
			if (node.contentEditable == 'false') return null;
			node = node.childNodes[offset];
			offset = 0;
		} else if (node.parentNode && !hasNodeDesc(node, true)) {
			offset = domIndex(node) + 1;
			node = node.parentNode;
		} else {
			return null;
		}
	}
}

export function isOnEdge(node: Node, offset: number, parent: Node) {
	for (let atStart = offset == 0, atEnd = offset == nodeSize(node); atStart || atEnd;) {
		if (node == parent) return true;
		const index = domIndex(node);
		node = node.parentNode!;
		if (!node) return false;
		atStart = atStart && index == 0;
		atEnd = atEnd && index == nodeSize(node) - 1;
	}
	return false;
}

export function hasNodeDesc(dom: Node, isBlock = false) {
	let desc;
	for (let cur: Node | null = dom; cur; cur = cur.parentNode) if ((desc = descOf(cur))) break;
	return (
		desc &&
		desc.node &&
		(!isBlock || desc.node.isBlock) &&
		(desc.dom == dom || desc.contentDOM == dom)
	);
}

// Work around Chrome issue https://bugs.chromium.org/p/chromium/issues/detail?id=447523
// (isCollapsed inappropriately returns true in shadow dom)
export function selectionCollapsed(domSel: DOMSelectionRange) {
	return (
		domSel.focusNode &&
		isEquivalentPosition(
			domSel.focusNode,
			domSel.focusOffset,
			domSel.anchorNode!,
			domSel.anchorOffset
		)
	);
}

export function writeSelection(sel: DOMSelection, range: DOMSelectionRange) {
	sel.collapse(range.anchorNode, range.anchorOffset);
	if (range.focusNode != range.anchorNode || range.focusOffset != range.anchorOffset)
		sel.extend(range.focusNode!, range.focusOffset);
}

export function keyEvent(keyCode: number, key: string) {
	const event = new Event('keydown', { bubbles: true, cancelable: true }) as KeyboardEvent;
	Object.assign(event, { keyCode, key, code: key });
	return event;
}

export function deepActiveElement(doc: Document) {
	let elt = doc.activeElement;
	while (elt && elt.shadowRoot) elt = elt.shadowRoot.activeElement;
	return elt;
}

export function caretFromPoint(
	doc: Document,
	x: number,
	y: number
): { node: Node; offset: number } | undefined {
	try {
		// Firefox throws for this call in hard-to-predict circumstances (#994)
		const pos = (doc as any).caretPositionFromPoint?.(x, y);
		if (pos) return clip(pos.offsetNode, pos.offset);
	} catch {
		// Use the other function.
	}
	const range = doc.caretRangeFromPoint?.(x, y);
	return range ? clip(range.startContainer, range.startOffset) : undefined;
}

/** Chrome returns an offset in the text of an `<input>`, which is not an offset in the DOM. */
const clip = (node: Node, offset: number) => ({ node, offset: Math.min(nodeSize(node), offset) });

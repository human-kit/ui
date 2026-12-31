import { descOf } from './desc.js';
import type { EditorState } from '../state/index.js';
import {
	nodeSize,
	textRange,
	parentNode,
	caretFromPoint,
	isElt,
	isText,
	contains,
	domIndex,
	hasNodeDesc,
	writeSelection
} from './dom.js';
import * as browser from './browser.js';
import type { EditorView } from './view.js';

export type Rect = { left: number; right: number; top: number; bottom: number };

function windowRect(doc: Document): Rect {
	const { visualViewport, innerWidth, innerHeight } = doc.defaultView!;
	const { width, height } = visualViewport ?? { width: innerWidth, height: innerHeight };
	return { left: 0, right: width, top: 0, bottom: height };
}

function getSide(value: number | Rect, side: keyof Rect): number {
	return typeof value == 'number' ? value : value[side];
}

function clientRect(node: HTMLElement): Rect {
	const rect = node.getBoundingClientRect();
	// Adjust for elements with style "transform: scale()"
	const scaleX = rect.width / node.offsetWidth || 1;
	const scaleY = rect.height / node.offsetHeight || 1;
	// Make sure scrollbar width isn't included in the rectangle
	return {
		left: rect.left,
		right: rect.left + node.clientWidth * scaleX,
		top: rect.top,
		bottom: rect.top + node.clientHeight * scaleY
	};
}

function rectNextTo(node: Node, offset: number, dir: -1 | 1): Rect | null {
	for (;;) {
		if (dir < 0 ? offset : offset < nodeSize(node)) {
			if (isText(node))
				return singleRect(
					textRange(node, offset + (dir < 0 ? -1 : 0), offset + (dir > 0 ? 1 : 0)),
					-dir
				);
			const next = node.childNodes[dir < 0 ? offset - 1 : offset];
			if (isText(next)) {
				node = next;
				offset = dir < 0 ? next.nodeValue!.length : 0;
			} else if (isElt(next)) return singleRect(next, -dir);
			else return null;
		} else if (hasNodeDesc(node, true) || !node.parentNode) {
			return null;
		} else {
			offset = domIndex(node) + (dir < 0 ? 0 : 1);
			node = node.parentNode;
		}
	}
}

export function scrollRectIntoView(view: EditorView, rect: Rect, startDOM: Node) {
	// Skip empty rects with all sides at 0, for example, when the element has no CSS box (display: none)
	if (!nonZero(rect) && rect.left == 0) return;

	const scrollThreshold = view.someProp('scrollThreshold') || 0;
	const scrollMargin = view.someProp('scrollMargin') || 5;
	const doc = view.dom.ownerDocument;
	for (let parent: Node | null = startDOM || view.dom; ;) {
		if (!parent) break;
		if (!isElt(parent)) {
			parent = parentNode(parent);
			continue;
		}
		const atTop: boolean = parent == doc.body;
		const style: CSSStyleDeclaration | null = atTop ? null : getComputedStyle(parent);
		const pos: string = style ? style.position : 'fixed';
		// Nothing scrolls in most elements around the editor: they need no measure.
		if (style && !/auto|scroll|hidden/.test(style.overflow)) {
			if (/^(fixed|sticky)$/.test(pos)) break;
			parent = pos == 'absolute' ? parent.offsetParent : parentNode(parent);
			continue;
		}
		const bounding = atTop ? windowRect(doc) : clientRect(parent);
		let moveX = 0;
		let moveY = 0;
		if (rect.top < bounding.top + getSide(scrollThreshold, 'top'))
			moveY = -(bounding.top - rect.top + getSide(scrollMargin, 'top'));
		else if (rect.bottom > bounding.bottom - getSide(scrollThreshold, 'bottom'))
			moveY =
				rect.bottom - rect.top > bounding.bottom - bounding.top
					? rect.top + getSide(scrollMargin, 'top') - bounding.top
					: rect.bottom - bounding.bottom + getSide(scrollMargin, 'bottom');
		if (rect.left < bounding.left + getSide(scrollThreshold, 'left'))
			moveX = -(bounding.left - rect.left + getSide(scrollMargin, 'left'));
		else if (rect.right > bounding.right - getSide(scrollThreshold, 'right'))
			moveX = rect.right - bounding.right + getSide(scrollMargin, 'right');
		if (moveX || moveY) {
			if (atTop) {
				doc.defaultView!.scrollBy(moveX, moveY);
			} else {
				const startX = parent.scrollLeft;
				const startY = parent.scrollTop;
				if (moveY) parent.scrollTop += moveY;
				if (moveX) parent.scrollLeft += moveX;
				const dX = parent.scrollLeft - startX;
				const dY = parent.scrollTop - startY;
				rect = {
					left: rect.left - dX,
					top: rect.top - dY,
					right: rect.right - dX,
					bottom: rect.bottom - dY
				};
			}
		}
		if (/^(fixed|sticky)$/.test(pos)) break;
		parent = pos == 'absolute' ? parent.offsetParent : parentNode(parent);
	}
}

// Store the scroll position of the editor's parent nodes, along with
// the top position of an element near the top of the editor, which
// will be used to make sure the visible viewport remains stable even
// when the size of the content above changes.
export function storeScrollPos(view: EditorView): {
	refDOM: HTMLElement;
	refTop: number;
	stack: { dom: HTMLElement; top: number; left: number }[];
} {
	const rect = view.dom.getBoundingClientRect();
	const startY = Math.max(0, rect.top);
	let refDOM: HTMLElement;
	let refTop: number;
	for (
		let x = (rect.left + rect.right) / 2, y = startY + 1;
		y < Math.min(innerHeight, rect.bottom);
		y += 5
	) {
		const dom = view.root.elementFromPoint(x, y);
		if (!dom || dom == view.dom || !view.dom.contains(dom)) continue;
		const localRect = dom.getBoundingClientRect();
		if (localRect.top >= startY - 20) {
			refDOM = dom as HTMLElement;
			refTop = localRect.top;
			break;
		}
	}
	return { refDOM: refDOM!, refTop: refTop!, stack: scrollStack(view.dom) };
}

function scrollStack(dom: Node): { dom: HTMLElement; top: number; left: number }[] {
	const stack = [];
	const doc = dom.ownerDocument;
	for (let cur: Node | null = dom; cur; cur = parentNode(cur)) {
		stack.push({
			dom: cur as HTMLElement,
			top: (cur as HTMLElement).scrollTop,
			left: (cur as HTMLElement).scrollLeft
		});
		if (dom == doc) break;
	}
	return stack;
}

// Reset the scroll position of the editor's parent nodes to that what
// it was before, when storeScrollPos was called.
export function resetScrollPos({
	refDOM,
	refTop,
	stack
}: {
	refDOM: HTMLElement;
	refTop: number;
	stack: { dom: HTMLElement; top: number; left: number }[];
}) {
	const newRefTop = refDOM ? refDOM.getBoundingClientRect().top : 0;
	const dTop = newRefTop == 0 ? 0 : newRefTop - refTop;
	for (const { dom, top, left } of stack) {
		if (dom.scrollTop != top + dTop) dom.scrollTop = top + dTop;
		if (dom.scrollLeft != left) dom.scrollLeft = left;
	}
}

export const focusPreventScroll = (dom: HTMLElement) => dom.focus({ preventScroll: true });

function findOffsetInNode(
	node: HTMLElement,
	coords: { top: number; left: number }
): { node: Node; offset: number } {
	let closest: Text | HTMLElement | undefined;
	let dxClosest = 2e8;
	let coordsClosest: { left: number; top: number } | undefined;
	let offset = 0;
	let rowBot = coords.top;
	let rowTop = coords.top;
	let firstBelow: { node: Text | HTMLElement; dx: number; rect: Rect; index: number } | undefined;
	for (
		let child = node.firstChild, childIndex = 0;
		child;
		child = child.nextSibling, childIndex++
	) {
		let rects;
		if (isElt(child)) rects = child.getClientRects();
		else if (isText(child)) rects = textRange(child).getClientRects();
		else continue;

		for (let i = 0; i < rects.length; i++) {
			const rect = rects[i];
			if (rect.top <= rowBot && rect.bottom >= rowTop) {
				rowBot = Math.max(rect.bottom, rowBot);
				rowTop = Math.min(rect.top, rowTop);
				const dx =
					rect.left > coords.left
						? rect.left - coords.left
						: rect.right < coords.left
							? coords.left - rect.right
							: 0;
				if (dx < dxClosest) {
					closest = child;
					dxClosest = dx;
					coordsClosest =
						dx && isText(closest)
							? {
									left: rect.right < coords.left ? rect.right : rect.left,
									top: coords.top
								}
							: coords;
					if (isElt(child) && dx)
						offset = childIndex + (coords.left >= (rect.left + rect.right) / 2 ? 1 : 0);
					continue;
				}
			} else if (rect.top > coords.top && (!firstBelow || firstBelow.rect.top < rect.top - 20)) {
				const dx = horizDist(coords.left, rect);
				if (!firstBelow || (!dx == !firstBelow.dx ? firstBelow.rect.top > rect.top : !dx))
					firstBelow = { node: child, rect, dx, index: childIndex };
			}
			if (
				!closest &&
				((coords.left >= rect.right && coords.top >= rect.top) ||
					(coords.left >= rect.left && coords.top >= rect.bottom))
			)
				offset = childIndex + 1;
		}
	}
	if (!closest && firstBelow) {
		closest = firstBelow.node;
		coordsClosest = {
			left: Math.max(firstBelow.rect.left, Math.min(firstBelow.rect.right, coords.left)),
			top: firstBelow.rect.top
		};
		offset = firstBelow.index;
		dxClosest = firstBelow.dx;
	}
	if (closest && isText(closest)) return findOffsetInText(closest, coordsClosest!);
	if (!closest || dxClosest) return { node, offset };
	return findOffsetInNode(closest, coordsClosest!);
}

function findOffsetInText(node: Text, coords: { top: number; left: number }) {
	const len = node.nodeValue!.length;
	const range = document.createRange();
	let result: { node: Node; offset: number } | undefined;
	for (let i = 0; i < len; i++) {
		range.setEnd(node, i + 1);
		range.setStart(node, i);
		const rect = singleRect(range, 1);
		if (rect.top == rect.bottom) continue;
		if (inRect(coords, rect)) {
			result = { node, offset: i + (coords.left >= (rect.left + rect.right) / 2 ? 1 : 0) };
			break;
		}
	}
	return result || { node, offset: 0 };
}

function inRect(coords: { top: number; left: number }, rect: Rect) {
	return (
		coords.left >= rect.left - 1 &&
		coords.left <= rect.right + 1 &&
		coords.top >= rect.top - 1 &&
		coords.top <= rect.bottom + 1
	);
}

function targetKludge(dom: HTMLElement, coords: { top: number; left: number }) {
	const parent = dom.parentNode;
	if (parent && /^li$/i.test(parent.nodeName) && coords.left < dom.getBoundingClientRect().left)
		return parent as HTMLElement;
	return dom;
}

function posFromElement(
	view: EditorView,
	elt: HTMLElement,
	coords: { top: number; left: number }
): { pos: number; affinity: -1 | 0 | 1 } {
	const { node, offset } = findOffsetInNode(elt, coords);
	let bias = -1;
	if (isElt(node) && !node.firstChild) {
		const rect = node.getBoundingClientRect();
		bias = rect.left != rect.right && coords.left > (rect.left + rect.right) / 2 ? 1 : -1;
	}
	return {
		pos: view.docView.posFromDOM(node, offset, bias),
		affinity: affinityFromCoords(node, offset, coords)
	};
}

function horizDist(x: number, rect: Rect) {
	return x < rect.left ? rect.left - x : x > rect.right ? x - rect.right : 0;
}

function affinityFromCoords(
	node: Node,
	offset: number,
	coords: { top: number; left: number }
): -1 | 0 | 1 {
	const before = rectNextTo(node, offset, -1);
	const after = rectNextTo(node, offset, 1);
	if (!before) return 1;
	if (!after) return -1;
	if (before.bottom <= after.top)
		// Different lines
		return coords.top > (before.bottom + after.top) / 2 ? 1 : -1;
	// Same line
	return horizDist(coords.left, before) < horizDist(coords.left, after) ? -1 : 1;
}

function posFromCaret(
	view: EditorView,
	node: Node,
	offset: number,
	coords: { top: number; left: number }
): { pos: number; affinity: -1 | 0 | 1 } | null {
	// Browser (in caretPosition/RangeFromPoint) will agressively
	// normalize towards nearby inline nodes. Since we are interested in
	// positions between block nodes too, we first walk up the hierarchy
	// of nodes to see if there are parent block nodes that the
	// coordinates fall vertically outside of.
	let outsideBlock = -1;
	let outsideAffinity: -1 | 0 | 1 = 0;
	for (let cur = node; cur != view.dom;) {
		const desc = view.docView.nearestDesc(cur, true);
		let rect;
		if (!desc) return null;
		// Ignore elements with zero-size bounding rectangles
		if (isElt(desc.dom) && ((rect = desc.dom.getBoundingClientRect()).width || rect.height)) {
			if (
				!desc.contentDOM &&
				!desc.node.isText &&
				coords.left >= rect.left &&
				coords.left <= rect.right &&
				coords.top >= rect.top &&
				coords.top <= rect.bottom
			) {
				// If we are inside a leaf, return the side of the leaf closer to the coords
				const before = desc.node.isBlock
					? coords.top < (rect.top + rect.bottom) / 2
					: coords.left < (rect.left + rect.right) / 2;
				return { pos: before ? desc.posBefore : desc.posAfter, affinity: before ? 1 : -1 };
			}
			if (desc.node.isBlock) {
				if (desc.parent && (coords.top < rect.top || coords.top > rect.bottom)) {
					if (!/^T(R|BODY|HEAD|FOOT)$/.test(desc.dom!.nodeName))
						[outsideBlock, outsideAffinity] =
							coords.top < rect.top ? [desc.posBefore, 1] : [desc.posAfter, -1];
				} else {
					break;
				}
			}
		}
		cur = desc.dom.parentNode!;
	}
	if (outsideBlock > -1) return { pos: outsideBlock, affinity: outsideAffinity };
	return {
		pos: view.docView.posFromDOM(node, offset, -1),
		affinity: affinityFromCoords(node, offset, coords)
	};
}

function elementFromPoint(
	element: HTMLElement,
	coords: { top: number; left: number },
	box: Rect
): HTMLElement {
	const len = element.childNodes.length;
	if (len && box.top < box.bottom) {
		for (
			let startI = Math.max(
					0,
					Math.min(len - 1, Math.floor((len * (coords.top - box.top)) / (box.bottom - box.top)) - 2)
				),
				i = startI;
			;
		) {
			const child = element.childNodes[i];
			if (isElt(child)) {
				const rects = child.getClientRects();
				for (let j = 0; j < rects.length; j++) {
					const rect = rects[j];
					if (inRect(coords, rect)) return elementFromPoint(child, coords, rect);
				}
			}
			if ((i = (i + 1) % len) == startI) break;
		}
	}
	return element;
}

// Given an x,y position on the editor, get the position in the document.
export function posAtCoords(view: EditorView, coords: { top: number; left: number }) {
	const doc = view.dom.ownerDocument;
	let node: Node | undefined;
	let offset = 0;
	const caret = caretFromPoint(doc, coords.left, coords.top);
	if (caret) ({ node, offset } = caret);

	let elt = ((view.root as any).elementFromPoint ? view.root : doc).elementFromPoint(
		coords.left,
		coords.top
	) as HTMLElement;
	let pos: number | undefined;
	let affinity: -1 | 0 | 1 = 0;
	if (!elt || !view.dom.contains(elt)) {
		const box = view.dom.getBoundingClientRect();
		if (!inRect(coords, box)) return null;
		elt = elementFromPoint(view.dom, coords, box);
		if (!elt) return null;
	}
	// Safari's caretRangeFromPoint returns nonsense when on a draggable element
	if (browser.safari) {
		for (let p: Node | null = elt; node && p; p = parentNode(p))
			if ((p as HTMLElement).draggable) node = undefined;
	}
	elt = targetKludge(elt, coords);
	if (node) {
		if (browser.gecko && isElt(node)) {
			// Firefox will sometimes return offsets into <input> nodes, which
			// have no actual children, from caretPositionFromPoint (#953)
			offset = Math.min(offset, node.childNodes.length);
			// It'll also move the returned position before image nodes,
			// even if those are behind it.
			if (offset < node.childNodes.length) {
				const next = node.childNodes[offset];
				let box;
				if (
					next.nodeName == 'IMG' &&
					(box = (next as HTMLElement).getBoundingClientRect()).right <= coords.left &&
					box.bottom > coords.top
				)
					offset++;
			}
		}
		let prev;
		// When clicking above the right side of an uneditable node, Chrome will report a cursor position after that node.
		if (
			browser.webkit &&
			offset &&
			isElt(node) &&
			isElt((prev = node.childNodes[offset - 1])) &&
			prev.contentEditable == 'false' &&
			prev.getBoundingClientRect().top >= coords.top
		)
			offset--;
		// Suspiciously specific kludge to work around caret*FromPoint
		// never returning a position at the end of the document
		if (
			node == view.dom &&
			offset == node.childNodes.length - 1 &&
			isElt(node.lastChild!) &&
			coords.top > node.lastChild.getBoundingClientRect().bottom
		) {
			pos = view.state.doc.content.size;
			// Ignore positions directly after a BR, since caret*FromPoint
			// 'round up' positions that would be more accurately placed
			// before the BR node.
		} else if (offset == 0 || !isElt(node) || node.childNodes[offset - 1].nodeName != 'BR') {
			const found = posFromCaret(view, node, offset, coords);
			if (found) ({ pos, affinity } = found);
		}
	}
	if (pos == null) ({ pos, affinity } = posFromElement(view, elt, coords));

	const desc = view.docView.nearestDesc(elt, true);
	return { pos, inside: desc ? desc.posAtStart - desc.border : -1, affinity };
}

function nonZero(rect: Rect) {
	return rect.top < rect.bottom || rect.left < rect.right;
}

function singleRect(target: HTMLElement | Range, bias: number): DOMRect {
	const rects = target.getClientRects();
	if (rects.length) {
		const first = rects[bias < 0 ? 0 : rects.length - 1];
		if (nonZero(first)) return first;
	}
	return Array.prototype.find.call(rects, nonZero) || target.getBoundingClientRect();
}

const BIDI = /[\u0590-\u05f4\u0600-\u06ff\u0700-\u08ac]/;

// Given a position in the document model, get a bounding box of the
// character at that position, relative to the window.
export function coordsAtPos(view: EditorView, pos: number, side: number): Rect {
	const { node, offset, atom } = view.docView.domFromPos(pos, side < 0 ? -1 : 1);

	if (isText(node)) {
		const text = node.nodeValue!;
		// An empty range is right in bidi context and at the end of a node.
		if (BIDI.test(text) || (side < 0 ? !offset : offset == text.length)) {
			const rect = singleRect(textRange(node, offset, offset), side);
			// Firefox returns bad results (the position before the space)
			// when querying a position directly after line-broken
			// whitespace. Detect this situation and and kludge around it
			if (browser.gecko && offset && /\s/.test(text[offset - 1]) && offset < text.length) {
				const rectBefore = singleRect(textRange(node, offset - 1, offset - 1), -1);
				if (rectBefore.top == rect.top) {
					const rectAfter = singleRect(textRange(node, offset, offset + 1), -1);
					if (rectAfter.top != rect.top)
						return flattenV(rectAfter, rectAfter.left < rectBefore.left);
				}
			}
			return rect;
		}
		return side < 0
			? flattenV(singleRect(textRange(node, offset - 1, offset), 1), false)
			: flattenV(singleRect(textRange(node, offset, offset + 1), -1), true);
	}

	const $dom = view.state.doc.resolve(pos - (atom || 0));
	// Return a horizontal line in block context
	if (!$dom.parent.inlineContent) {
		if (atom == null && offset && (side < 0 || offset == nodeSize(node))) {
			const before = node.childNodes[offset - 1];
			if (isElt(before)) return flattenH(before.getBoundingClientRect(), false);
		}
		if (atom == null && offset < nodeSize(node)) {
			const after = node.childNodes[offset];
			if (isElt(after)) return flattenH(after.getBoundingClientRect(), true);
		}
		return flattenH((node as HTMLElement).getBoundingClientRect(), side >= 0);
	}

	// Inline, not in text node (this is not Bidi-safe)
	if (atom == null && offset && (side < 0 || offset == nodeSize(node))) {
		const before = node.childNodes[offset - 1];
		const target = isText(before)
			? textRange(before, nodeSize(before))
			: // BR nodes tend to only return the rectangle before them.
				// Only use them if they are the last element in their parent
				isElt(before) && (before.nodeName != 'BR' || !before.nextSibling)
				? before
				: null;
		if (target) return flattenV(singleRect(target, 1), false);
	}
	if (atom == null && offset < nodeSize(node)) {
		let after = node.childNodes[offset];
		while (descOf(after)?.ignoreForCoords) after = after.nextSibling!;
		const target = !after
			? null
			: isText(after)
				? textRange(after, 0, 0)
				: isElt(after)
					? after
					: null;
		if (target) return flattenV(singleRect(target, -1), true);
	}
	// All else failed, just try to get a rectangle for the target node
	return flattenV(
		singleRect(isText(node) ? textRange(node) : (node as HTMLElement), -side),
		side >= 0
	);
}

function flattenV(rect: DOMRect, left: boolean) {
	if (rect.width == 0) return rect;
	const x = left ? rect.left : rect.right;
	return { top: rect.top, bottom: rect.bottom, left: x, right: x };
}

function flattenH(rect: DOMRect, top: boolean) {
	if (rect.height == 0) return rect;
	const y = top ? rect.top : rect.bottom;
	return { top: y, bottom: y, left: rect.left, right: rect.right };
}

function withFlushedState<T>(view: EditorView, state: EditorState, f: () => T): T {
	const viewState = view.state;
	const active = view.root.activeElement as HTMLElement;
	if (viewState != state) view.updateState(state);
	if (active != view.dom) view.focus();
	try {
		return f();
	} finally {
		if (viewState != state) view.updateState(viewState);
		if (active != view.dom && active) active.focus();
	}
}

// Whether vertical position motion in a given direction
// from a position would leave a text block.
function endOfTextblockVertical(view: EditorView, state: EditorState, dir: 'up' | 'down') {
	const sel = state.selection;
	const $pos = dir == 'up' ? sel.$from : sel.$to;
	return withFlushedState(view, state, () => {
		let { node: dom } = view.docView.domFromPos($pos.pos, dir == 'up' ? -1 : 1);
		for (;;) {
			const nearest = view.docView.nearestDesc(dom, true);
			if (!nearest) break;
			if (nearest.node.isBlock) {
				dom = nearest.contentDOM || nearest.dom;
				break;
			}
			dom = nearest.dom.parentNode!;
		}
		const coords = coordsAtPos(view, $pos.pos, 1);
		for (let child = dom.firstChild; child; child = child.nextSibling) {
			let boxes;
			if (isElt(child)) boxes = child.getClientRects();
			else if (isText(child)) boxes = textRange(child, 0, child.nodeValue!.length).getClientRects();
			else continue;
			for (let i = 0; i < boxes.length; i++) {
				const box = boxes[i];
				if (
					box.bottom > box.top + 1 &&
					(dir == 'up'
						? coords.top - box.top > (box.bottom - coords.top) * 2
						: box.bottom - coords.bottom > (coords.bottom - box.top) * 2)
				)
					return false;
			}
		}
		return true;
	});
}

const maybeRTL = /[\u0590-\u08ac]/;

function endOfTextblockHorizontal(
	view: EditorView,
	state: EditorState,
	dir: 'left' | 'right' | 'forward' | 'backward'
) {
	const { $head } = state.selection;
	if (!$head.parent.isTextblock) return false;
	const offset = $head.parentOffset;
	const atStart = !offset;
	const atEnd = offset == $head.parent.content.size;
	const sel: Selection = view.domSelection()!;
	if (!sel) return $head.pos == $head.start() || $head.pos == $head.end();
	// If the textblock is all LTR, or the browser doesn't support
	// Selection.modify (Edge), fall back to a primitive approach
	if (!maybeRTL.test($head.parent.textContent) || !(sel as any).modify)
		return dir == 'left' || dir == 'backward' ? atStart : atEnd;

	return withFlushedState(view, state, () => {
		// This is a huge hack, but appears to be the best we can
		// currently do: use `Selection.modify` to move the selection by
		// one character, and see if that moves the cursor out of the
		// textblock (or doesn't move it at all, when at the start/end of
		// the document).
		const range = view.domSel.readRange();
		const oldBidiLevel = (sel as any).caretBidiLevel; // Only for Firefox
		(sel as any).modify('move', dir, 'character');
		const parentDOM = $head.depth ? view.docView.domAfterPos($head.before()) : view.dom;
		const { focusNode: newNode, focusOffset: newOff } = view.domSel.readRange();
		const result =
			(newNode && !contains(parentDOM, newNode)) ||
			(range.focusNode == newNode && range.focusOffset == newOff);
		// Restore the previous selection
		writeSelection(sel, range);
		if (oldBidiLevel != null) (sel as any).caretBidiLevel = oldBidiLevel;
		return result;
	});
}

export type TextblockDir = 'up' | 'down' | 'left' | 'right' | 'forward' | 'backward';

let cachedState: EditorState | null = null;
let cachedDir: TextblockDir | null = null;
let cachedResult: boolean = false;
export function endOfTextblock(view: EditorView, state: EditorState, dir: TextblockDir) {
	if (cachedState == state && cachedDir == dir) return cachedResult;
	cachedState = state;
	cachedDir = dir;
	return (cachedResult =
		dir == 'up' || dir == 'down'
			? endOfTextblockVertical(view, state, dir)
			: endOfTextblockHorizontal(view, state, dir));
}

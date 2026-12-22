import { descOf } from './desc.js';
import {
	Selection,
	NodeSelection,
	TextSelection,
	type EditorState,
	isTextSelection,
	isNodeSelection,
	isAllSelection
} from '../state/index.js';
import type { EditorView } from './view.js';
import * as browser from './browser.js';
import {
	domIndex,
	selectionCollapsed,
	isElt,
	isText,
	nodeSize,
	textNodeBefore,
	textNodeAfter
} from './dom.js';

function moveSelectionBlock(state: EditorState, dir: number) {
	const { $anchor, $head } = state.selection;
	const $side = dir > 0 ? $anchor.max($head) : $anchor.min($head);
	const $start = !$side.parent.inlineContent
		? $side
		: $side.depth
			? state.doc.resolve(dir > 0 ? $side.after() : $side.before())
			: null;
	return $start && Selection.findFrom($start, dir);
}

function apply(view: EditorView, sel: Selection) {
	view.dispatch(view.state.tr.setSelection(sel).scrollIntoView());
	return true;
}

function selectHorizontally(view: EditorView, dir: number, mods: string) {
	const sel = view.state.selection;
	if (isTextSelection(sel)) {
		if (mods.indexOf('s') > -1) {
			const { $head } = sel;
			const node = $head.textOffset ? null : dir < 0 ? $head.nodeBefore : $head.nodeAfter;
			if (!node || node.isText || !node.isLeaf) return false;
			const $newHead = view.state.doc.resolve($head.pos + node.nodeSize * (dir < 0 ? -1 : 1));
			return apply(view, new TextSelection(sel.$anchor, $newHead));
		} else if (!sel.empty) {
			return false;
		} else if (view.endOfTextblock(dir > 0 ? 'forward' : 'backward')) {
			const next = moveSelectionBlock(view.state, dir);
			if (next && isNodeSelection(next)) return apply(view, next);
			return false;
		} else if (!browser.mac || mods.indexOf('m') < 0) {
			const $head = sel.$head;
			const node = $head.textOffset ? null : dir < 0 ? $head.nodeBefore : $head.nodeAfter;
			let desc;
			if (!node || node.isText) return false;
			const nodePos = dir < 0 ? $head.pos - node.nodeSize : $head.pos;
			if (!(node.isAtom || ((desc = view.docView.descAt(nodePos)) && !desc.contentDOM)))
				return false;
			if (NodeSelection.isSelectable(node)) {
				return apply(
					view,
					new NodeSelection(dir < 0 ? view.state.doc.resolve($head.pos - node.nodeSize) : $head)
				);
			} else {
				// Chrome and Safari will introduce extra pointless cursor
				// positions around inline uneditable nodes (#937), and
				// Firefox will sometimes just plain refuse to move across
				// them (#1592), so in this situation we move the cursor
				// ourselves.
				return apply(
					view,
					new TextSelection(view.state.doc.resolve(dir < 0 ? nodePos : nodePos + node.nodeSize))
				);
			}
		}
	} else if (isNodeSelection(sel) && sel.node.isInline) {
		return apply(view, new TextSelection(dir > 0 ? sel.$to : sel.$from));
	} else {
		const next = moveSelectionBlock(view.state, dir);
		if (next) return apply(view, next);
		return false;
	}
}

function isIgnorable(dom: Node, dir: number) {
	const desc = descOf(dom);
	return desc
		? desc.size == 0 && (dir < 0 || dom.nextSibling || dom.nodeName != 'BR')
		: isElt(dom) && dom.contentEditable == 'false';
}

function skipIgnoredNodes(view: EditorView, dir: number) {
	return dir < 0 ? skipIgnoredNodesBefore(view) : skipIgnoredNodesAfter(view);
}

// Make sure the cursor isn't directly after one or more ignored
// nodes, which will confuse the browser's cursor motion logic.
function skipIgnoredNodesBefore(view: EditorView) {
	const sel = view.domSel.readRange();
	let node = sel.focusNode!;
	let offset = sel.focusOffset;
	if (!node || !view.dom.contains(node)) return;
	let moveNode;
	let moveOffset: number | undefined;
	let force = false;
	// Gecko will do odd things when the selection is directly in front
	// of a non-editable node, so in that case, move it into the next
	// node if possible. Issue prosemirror/prosemirror#832.
	if (
		browser.gecko &&
		isElt(node) &&
		offset < nodeSize(node) &&
		isIgnorable(node.childNodes[offset], -1)
	)
		force = true;
	for (;;) {
		if (offset > 0) {
			if (!isElt(node)) break;
			const before = node.childNodes[offset - 1];
			if (isIgnorable(before, -1)) {
				moveNode = node;
				moveOffset = --offset;
			} else if (isText(before)) {
				node = before;
				offset = node.nodeValue!.length;
			} else {
				break;
			}
		} else if (isBlockNode(node)) {
			break;
		} else {
			let prev = node.previousSibling;
			while (prev && isIgnorable(prev, -1)) {
				moveNode = node.parentNode;
				moveOffset = domIndex(prev);
				prev = prev.previousSibling;
			}
			if (!prev) {
				node = node.parentNode!;
				if (node == view.dom) break;
				offset = 0;
			} else {
				node = prev;
				offset = nodeSize(node);
			}
		}
	}
	if (force) setSelFocus(view, node, offset);
	else if (moveNode) setSelFocus(view, moveNode, moveOffset!);
}

// Make sure the cursor isn't directly before one or more ignored
// nodes.
function skipIgnoredNodesAfter(view: EditorView) {
	const sel = view.domSel.readRange();
	let node = sel.focusNode!;
	let offset = sel.focusOffset;
	if (!node || !view.dom.contains(node)) return;
	let len = nodeSize(node);
	let moveNode;
	let moveOffset: number | undefined;
	for (;;) {
		if (offset < len) {
			if (!isElt(node)) break;
			const after = node.childNodes[offset];
			if (isIgnorable(after, 1)) {
				moveNode = node;
				moveOffset = ++offset;
			} else {
				break;
			}
		} else if (isBlockNode(node)) {
			break;
		} else {
			let next = node.nextSibling;
			while (next && isIgnorable(next, 1)) {
				moveNode = next.parentNode;
				moveOffset = domIndex(next) + 1;
				next = next.nextSibling;
			}
			if (!next) {
				node = node.parentNode!;
				if (node == view.dom) break;
				offset = len = 0;
			} else {
				node = next;
				offset = 0;
				len = nodeSize(node);
			}
		}
	}
	if (moveNode) setSelFocus(view, moveNode, moveOffset!);
}

function isBlockNode(dom: Node) {
	for (let scan: Node | null = dom; scan; scan = scan.parentNode) {
		const desc = descOf(scan);
		if (desc) return desc.node ? desc.node.isBlock : false;
	}
	return false;
}

function setSelFocus(view: EditorView, node: Node, offset: number) {
	if (!isText(node)) {
		let before;
		let after;
		if ((after = textNodeAfter(node, offset))) {
			node = after;
			offset = 0;
		} else if ((before = textNodeBefore(node, offset))) {
			node = before;
			offset = before.nodeValue!.length;
		}
	}

	const sel = view.domSelection();
	const range = view.domSel.readRange();
	if (!sel) return;
	if (selectionCollapsed(range)) {
		sel.collapse(node, offset);
	} else if (sel.extend) {
		sel.collapse(range.anchorNode, range.anchorOffset);
		sel.extend(node, offset);
	}
	view.domSel.ignore();
	const { state } = view;
	// If no state update ends up happening, reset the selection.
	setTimeout(() => {
		if (view.state == state) view.domSel.sync();
	}, 50);
}

function findDirection(view: EditorView, pos: number): 'rtl' | 'ltr' {
	const $pos = view.state.doc.resolve(pos);
	if (!(browser.chrome || browser.windows) && $pos.parent.inlineContent) {
		const coords = view.coordsAtPos(pos);
		if (pos > $pos.start()) {
			const before = view.coordsAtPos(pos - 1);
			const mid = (before.top + before.bottom) / 2;
			if (mid > coords.top && mid < coords.bottom && Math.abs(before.left - coords.left) > 1)
				return before.left < coords.left ? 'ltr' : 'rtl';
		}
		if (pos < $pos.end()) {
			const after = view.coordsAtPos(pos + 1);
			const mid = (after.top + after.bottom) / 2;
			if (mid > coords.top && mid < coords.bottom && Math.abs(after.left - coords.left) > 1)
				return after.left > coords.left ? 'ltr' : 'rtl';
		}
	}
	let block: Element = view.dom;
	for (let d = $pos.depth; d > 0; d--)
		if ($pos.node(d).isBlock) {
			block = (view.nodeDOM($pos.before(d)) as Element) || block;
			break;
		}
	const computed = getComputedStyle(block).direction;
	return computed == 'rtl' ? 'rtl' : 'ltr';
}

// Check whether vertical selection motion would involve node
// selections. If so, apply it (if not, the result is left to the
// browser)
function selectVertically(view: EditorView, dir: number, mods: string) {
	const sel = view.state.selection;
	if ((isTextSelection(sel) && !sel.empty) || mods.indexOf('s') > -1) return false;
	if (browser.mac && mods.indexOf('m') > -1) return false;
	const { $from, $to } = sel;

	if (!$from.parent.inlineContent || view.endOfTextblock(dir < 0 ? 'up' : 'down')) {
		const next = moveSelectionBlock(view.state, dir);
		if (next && isNodeSelection(next)) return apply(view, next);
	}
	if (!$from.parent.inlineContent) {
		const side = dir < 0 ? $from : $to;
		const beyond = isAllSelection(sel) ? Selection.near(side, dir) : Selection.findFrom(side, dir);
		return beyond ? apply(view, beyond) : false;
	}
	return false;
}

function stopNativeHorizontalDelete(view: EditorView, dir: number) {
	if (!isTextSelection(view.state.selection)) return true;
	const { $head, $anchor, empty } = view.state.selection;
	if (!$head.sameParent($anchor)) return true;
	if (!empty) return false;
	if (view.endOfTextblock(dir > 0 ? 'forward' : 'backward')) return true;
	const nextNode = !$head.textOffset && (dir < 0 ? $head.nodeBefore : $head.nodeAfter);
	if (nextNode && !nextNode.isText) {
		const tr = view.state.tr;
		if (dir < 0) tr.delete($head.pos - nextNode.nodeSize, $head.pos);
		else tr.delete($head.pos, $head.pos + nextNode.nodeSize);
		view.dispatch(tr);
		return true;
	}
	return false;
}

function switchEditable(view: EditorView, node: HTMLElement, state: string) {
	view.domObserver.stopped(() => (node.contentEditable = state));
}

// Issue #867 / #1090 / https://bugs.chromium.org/p/chromium/issues/detail?id=903821
// In which Safari (and at some point in the past, Chrome) does really
// wrong things when the down arrow is pressed when the cursor is
// directly at the start of a textblock and has an uneditable node
// after it
function safariDownArrowBug(view: EditorView) {
	if (!browser.safari || view.state.selection.$head.parentOffset > 0) return false;
	const { focusNode, focusOffset } = view.domSel.readRange();
	if (
		focusNode &&
		isElt(focusNode) &&
		focusOffset == 0 &&
		focusNode.firstChild &&
		isElt(focusNode.firstChild) &&
		focusNode.firstChild.contentEditable == 'false'
	) {
		const child = focusNode.firstChild;
		switchEditable(view, child, 'true');
		setTimeout(() => switchEditable(view, child, 'false'), 20);
	}
	return false;
}

// A backdrop key mapping used to make sure we always suppress keys
// that have a dangerous default effect, even if the commands they are
// bound to return false, and to make sure that cursor-motion keys
// find a cursor (as opposed to a node selection) when pressed. For
// cursor-motion keys, the code in the handlers also takes care of
// block selections.

function getMods(event: KeyboardEvent) {
	let result = '';
	if (event.ctrlKey) result += 'c';
	if (event.metaKey) result += 'm';
	if (event.altKey) result += 'a';
	if (event.shiftKey) result += 's';
	return result;
}

export function captureKeyDown(view: EditorView, event: KeyboardEvent) {
	const code = event.keyCode;
	const mods = getMods(event);
	if (code == 8 || (browser.mac && code == 72 && mods == 'c')) {
		// Backspace, Ctrl-h on Mac
		return stopNativeHorizontalDelete(view, -1) || skipIgnoredNodes(view, -1);
	} else if ((code == 46 && !event.shiftKey) || (browser.mac && code == 68 && mods == 'c')) {
		// Delete, Ctrl-d on Mac
		return stopNativeHorizontalDelete(view, 1) || skipIgnoredNodes(view, 1);
	} else if (code == 13 || code == 27) {
		// Enter, Esc
		return true;
	} else if (code == 37 || (browser.mac && code == 66 && mods == 'c')) {
		// Left arrow, Ctrl-b on Mac
		const dir =
			code == 37 ? (findDirection(view, view.state.selection.from) == 'ltr' ? -1 : 1) : -1;
		return selectHorizontally(view, dir, mods) || skipIgnoredNodes(view, dir);
	} else if (code == 39 || (browser.mac && code == 70 && mods == 'c')) {
		// Right arrow, Ctrl-f on Mac
		const dir = code == 39 ? (findDirection(view, view.state.selection.from) == 'ltr' ? 1 : -1) : 1;
		return selectHorizontally(view, dir, mods) || skipIgnoredNodes(view, dir);
	} else if (code == 38 || (browser.mac && code == 80 && mods == 'c')) {
		// Up arrow, Ctrl-p on Mac
		return selectVertically(view, -1, mods) || skipIgnoredNodes(view, -1);
	} else if (code == 40 || (browser.mac && code == 78 && mods == 'c')) {
		// Down arrow, Ctrl-n on Mac
		return safariDownArrowBug(view) || selectVertically(view, 1, mods) || skipIgnoredNodes(view, 1);
	} else if (
		mods == (browser.mac ? 'm' : 'c') &&
		(code == 66 || code == 73 || code == 89 || code == 90)
	) {
		// Mod-[biyz]
		return true;
	}
	return false;
}

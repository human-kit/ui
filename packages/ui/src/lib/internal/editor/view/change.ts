import { descOf, TextViewDesc } from './desc.js';
import {
	Fragment,
	DOMParser,
	type TagParseRule,
	type Node,
	type Mark,
	type ResolvedPos,
	type TextNode
} from '../model/index.js';
import { type Transaction, Selection, TextSelection, isTextSelection } from '../state/index.js';

import { selectionBetween, selectionFromDOM } from './selection.js';
import { selectionCollapsed, type DOMNode, isElt, contains } from './dom.js';
import * as browser from './browser.js';
import type { EditorView } from './view.js';
import { dispatchKey } from './input.js';

// Note that all referencing and parsing is done with the
// start-of-operation selection and document, since that's the one
// that the DOM represents. If any changes came in in the meantime,
// the modification is mapped over those before it is applied, in
// readDOMChange.

function parseBetween(
	view: EditorView,
	from_: number,
	to_: number,
	addedNodes: readonly DOMNode[]
) {
	let { node: parent, fromOffset, toOffset, from, to } = view.docView.parseRange(from_, to_);

	const domSel = view.domSel.range;
	let find: { node: DOMNode; offset: number; pos?: number }[] | undefined;
	const anchor = domSel.anchorNode;
	if (anchor && contains(view.dom, anchor)) {
		find = [{ node: anchor, offset: domSel.anchorOffset }];
		if (!selectionCollapsed(domSel))
			find.push({ node: domSel.focusNode!, offset: domSel.focusOffset });
	}
	// Work around issue in Chrome where backspacing sometimes replaces
	// the deleted content with a random BR node (issues #799, #831)
	if (browser.chrome && view.input.lastKeyCode === 8) {
		for (let off = toOffset; off > fromOffset; off--) {
			const node = parent.childNodes[off - 1];
			const desc = descOf(node);
			if (node.nodeName == 'BR' && !desc) {
				toOffset = off;
				break;
			}
			if (!desc || desc.size) break;
		}
	}
	const startDoc = view.state.doc;
	const parser = view.someProp('domParser') || DOMParser.fromSchema(view.state.schema);
	const $from = startDoc.resolve(from);

	let sel = null;
	const doc = parser.parse(parent, {
		topNode: $from.parent,
		topMatch: $from.parent.contentMatchAt($from.index()),
		topOpen: true,
		from: fromOffset,
		to: toOffset,
		preserveWhitespace: $from.parent.type.whitespace == 'pre' ? 'full' : true,
		findPositions: find,
		ruleFromNode: ruleFromNode(addedNodes),
		context: $from
	});
	if (find && find[0].pos != null) {
		const anchor = find[0].pos;
		let head = find[1] && find[1].pos;
		if (head == null) head = anchor;
		sel = { anchor: anchor + from, head: head + from };
	}
	return { doc, sel, from, to };
}

/**
 * The result of `parseBetween` when only the text of one text node changed, which is what nearly
 * every key does: the new node comes from the text, with no parse of the DOM. Returns `null` when
 * the parser could give another result.
 */
function parseText(view: EditorView, dom: Text, from: number, to: number) {
	const desc = descOf(dom);
	const text = dom.nodeValue!;
	const { anchorNode, anchorOffset, focusNode, focusOffset } = view.domSel.range;
	if (
		!(desc instanceof TextViewDesc) ||
		desc.nodeDOM != dom ||
		!text ||
		/[\r\n]/.test(text) ||
		anchorNode != dom ||
		focusNode != dom ||
		view.someProp('domParser')
	) {
		return null;
	}
	const { parent } = view.state.doc.resolve(from);
	const doc = parent.copy(Fragment.from((desc.node as TextNode).withText(text)));
	return { doc, sel: { anchor: from + anchorOffset, head: from + focusOffset }, from, to };
}

const ruleFromNode =
	(added: readonly DOMNode[]) =>
	(dom: DOMNode): Omit<TagParseRule, 'tag'> | null => {
		const desc = descOf(dom);
		if (desc) {
			return desc.parseRule(added);
		} else if (/^ProseMirror-(separator|trailingBreak)$/.test((dom as HTMLElement).className)) {
			return { ignore: true };
		} else if (dom.nodeName == 'BR' && dom.parentNode) {
			// Safari replaces the list item or table cell with a BR
			// directly in the list node (?!) if you delete the last
			// character in a list item or table cell (#708, #862)
			if (browser.safari && /^(ul|ol)$/i.test(dom.parentNode.nodeName)) {
				const skip = document.createElement('div');
				skip.appendChild(document.createElement('li'));
				return { skip } as any;
			} else if (
				dom.parentNode.lastChild == dom ||
				(browser.safari && /^(tr|table)$/i.test(dom.parentNode.nodeName))
			) {
				return { ignore: true };
			}
		} else if (dom.nodeName == 'IMG' && (dom as HTMLElement).getAttribute('mark-placeholder')) {
			return { ignore: true };
		}
		return null;
	};

const isInline =
	/^(a|abbr|acronym|b|bd[io]|big|br|button|cite|code|data(list)?|del|dfn|em|i|img|ins|kbd|label|map|mark|meter|output|q|ruby|s|samp|small|span|strong|su[bp]|time|u|tt|var)$/i;

export function readDOMChange(
	view: EditorView,
	from: number,
	to: number,
	selChange: boolean,
	typeOver: boolean,
	addedNodes: readonly DOMNode[],
	text: Text | null
) {
	const compositionID =
		view.input.compositionPendingChanges || (view.composing ? view.input.compositionID : 0);
	view.input.compositionPendingChanges = 0;

	if (from < 0) {
		const origin =
			view.input.lastSelectionTime > Date.now() - 50 ? view.input.lastSelectionOrigin : null;
		const newSel = selectionFromDOM(view, view.domSel.range, origin);
		if (newSel && !view.state.selection.eq(newSel) && view.domSel.active) {
			if (
				browser.chrome &&
				browser.android &&
				view.input.lastKeyCode === 13 &&
				Date.now() - 100 < view.input.lastKeyCodeTime &&
				dispatchKey(view, 'Enter')
			)
				return;
			const tr = view.state.tr.setSelection(newSel);
			if (origin == 'pointer') tr.setMeta('pointer', true);
			else if (origin == 'key') tr.scrollIntoView();
			if (compositionID) tr.setMeta('composition', compositionID);
			view.dispatch(tr);
		}
		return;
	}

	const $before = view.state.doc.resolve(from);
	const shared = $before.sharedDepth(to);
	from = $before.before(shared + 1);
	to = view.state.doc.resolve(to).after(shared + 1);

	const sel = view.state.selection;
	const parse =
		(text && parseText(view, text, from, to)) || parseBetween(view, from, to, addedNodes);

	const doc = view.state.doc;
	const compare = doc.slice(parse.from, parse.to);
	let preferredPos;
	let preferredSide: 'start' | 'end';
	// Prefer anchoring to end when Backspace is pressed
	if (view.input.lastKeyCode === 8 && Date.now() - 100 < view.input.lastKeyCodeTime) {
		preferredPos = view.state.selection.to;
		preferredSide = 'end';
	} else {
		preferredPos = view.state.selection.from;
		preferredSide = 'start';
	}
	const isAfterEnter = view.input.lastKeyCode === 13;
	view.input.lastKeyCode = null;

	let change = findDiff(
		compare.content,
		parse.doc.content,
		parse.from,
		preferredPos,
		preferredSide
	);
	if (change) view.input.domChangeCount++;
	if (change && isAfterEnter && readCorrectedEnter(view, change, parse, compositionID)) return;
	if (
		((browser.ios && view.input.lastIOSEnter > Date.now() - 225) || browser.android) &&
		addedNodes.some((n) => isElt(n) && !isInline.test(n.nodeName)) &&
		(!change || change.endA >= change.endB) &&
		dispatchKey(view, 'Enter')
	) {
		view.input.lastIOSEnter = 0;
		return;
	}
	if (!change) {
		if (
			typeOver &&
			isTextSelection(sel) &&
			!sel.empty &&
			sel.$head.sameParent(sel.$anchor) &&
			!view.composing &&
			!(parse.sel && parse.sel.anchor != parse.sel.head)
		) {
			change = { start: sel.from, endA: sel.to, endB: sel.to };
		} else {
			if (parse.sel) {
				const sel = resolveSelection(view, view.state.doc, parse.sel);
				if (sel && !sel.eq(view.state.selection)) {
					const tr = view.state.tr.setSelection(sel);
					if (compositionID) tr.setMeta('composition', compositionID);
					view.dispatch(tr);
				}
			}
			return;
		}
	}

	// Handle the case where overwriting a selection by typing matches
	// the start or end of the selected content, creating a change
	// that's smaller than what was actually overwritten.
	if (
		view.state.selection.from < view.state.selection.to &&
		change.start == change.endB &&
		isTextSelection(view.state.selection)
	) {
		if (
			change.start > view.state.selection.from &&
			change.start <= view.state.selection.from + 2 &&
			view.state.selection.from >= parse.from
		) {
			change.start = view.state.selection.from;
		} else if (
			change.endA < view.state.selection.to &&
			change.endA >= view.state.selection.to - 2 &&
			view.state.selection.to <= parse.to
		) {
			change.endB += view.state.selection.to - change.endA;
			change.endA = view.state.selection.to;
		}
	}

	const $from = parse.doc.resolveNoCache(change.start - parse.from);
	let $to = parse.doc.resolveNoCache(change.endB - parse.from);
	const $fromA = doc.resolve(change.start);
	const inlineChange =
		$from.sameParent($to) && $from.parent.inlineContent && $fromA.end() >= change.endA;
	// If this looks like the effect of pressing Enter (or was recorded
	// as being an iOS enter press), just dispatch an Enter key instead.
	if (
		((browser.ios &&
			view.input.lastIOSEnter > Date.now() - 225 &&
			(!inlineChange || addedNodes.some((n) => n.nodeName == 'DIV' || n.nodeName == 'P'))) ||
			(!inlineChange && looksLikeEnter(parse.doc, $from.pos, $to.pos))) &&
		dispatchKey(view, 'Enter')
	) {
		view.input.lastIOSEnter = 0;
		return;
	}
	// Same for backspace
	if (
		view.state.selection.anchor > change.start &&
		(inlineChange
			? change.endA > change.start && change.endB == change.start
			: looksLikeBlockJoin(doc, change.start, change.endA, $from, $to)) &&
		dispatchKey(view, 'Backspace')
	) {
		if (browser.android && browser.chrome) view.domSel.suppressChanges();
		return;
	}

	// Chrome will occasionally, during composition, delete the
	// entire composition and then immediately insert it again. This is
	// used to detect that situation.
	if (browser.chrome && change.endB == change.start) view.input.lastChromeDelete = Date.now();

	// This tries to detect Android virtual keyboard
	// enter-and-pick-suggestion action. That sometimes (see issue
	// #1059) first fires a DOM mutation, before moving the selection to
	// the newly created block. And then, because ProseMirror cleans up
	// the DOM selection, it gives up moving the selection entirely,
	// leaving the cursor in the wrong place. When that happens, we drop
	// the new paragraph from the initial change, and fire a simulated
	// enter key afterwards.
	if (
		browser.android &&
		!inlineChange &&
		$from.start() != $to.start() &&
		$to.parentOffset == 0 &&
		$from.depth == $to.depth &&
		parse.sel &&
		parse.sel.anchor == parse.sel.head &&
		parse.sel.head == change.endA
	) {
		change.endB -= 2;
		$to = parse.doc.resolveNoCache(change.endB - parse.from);
		setTimeout(() => dispatchKey(view, 'Enter'), 20);
	}

	const chFrom = change.start;
	const chTo = change.endA;

	const mkTr = (base?: Transaction) => {
		const tr =
			base ||
			view.state.tr.replace(
				chFrom,
				chTo,
				parse.doc.slice(change!.start - parse.from, change!.endB - parse.from)
			);
		if (parse.sel) {
			const sel = resolveSelection(view, tr.doc, parse.sel);
			// Chrome will sometimes, during composition, report the
			// selection in the wrong place. If it looks like that is
			// happening, don't update the selection.
			if (
				sel &&
				!(
					browser.chrome &&
					view.composing &&
					sel.empty &&
					(change!.start != change!.endB || view.input.lastChromeDelete < Date.now() - 100) &&
					(sel.head == chFrom || sel.head == tr.mapping.map(chTo) - 1)
				)
			)
				tr.setSelection(sel);
		}
		if (compositionID) tr.setMeta('composition', compositionID);
		return tr.scrollIntoView();
	};

	let markChange;
	if (inlineChange) {
		if ($from.pos == $to.pos) {
			// Deletion
			const tr = mkTr(view.state.tr.delete(chFrom, chTo));
			const marks = doc.resolve(change.start).marksAcross(doc.resolve(change.endA));
			if (marks) tr.ensureMarks(marks);
			view.dispatch(tr);
		} else if (
			// Adding or removing a mark
			change.endA == change.endB &&
			(markChange = isMarkChange(
				$from.parent.content.cut($from.parentOffset, $to.parentOffset),
				$fromA.parent.content.cut($fromA.parentOffset, change.endA - $fromA.start())
			))
		) {
			const tr = mkTr(view.state.tr);
			if (markChange.type == 'add') tr.addMark(chFrom, chTo, markChange.mark);
			else tr.removeMark(chFrom, chTo, markChange.mark);
			view.dispatch(tr);
		} else if (
			$from.parent.child($from.index()).isText &&
			$from.index() == $to.index() - ($to.textOffset ? 0 : 1)
		) {
			// Both positions in the same text node -- simply insert text
			const text = $from.parent.textBetween($from.parentOffset, $to.parentOffset);
			const deflt = () => mkTr(view.state.tr.insertText(text, chFrom, chTo));
			if (!view.someProp('handleTextInput', (f) => f(view, chFrom, chTo, text, deflt)))
				view.dispatch(deflt());
		} else {
			view.dispatch(mkTr());
		}
	} else {
		view.dispatch(mkTr());
	}

	// Chrome on Android types a new line as a "\n", which is read as a line break node. It then
	// keeps its caret before that node, and only a selection written again takes it after.
	const lineBreak = view.state.schema.linebreakReplacement;
	const { empty, $from: $caret } = view.state.selection;
	if (
		browser.android &&
		browser.chrome &&
		!view.composing &&
		empty &&
		lineBreak &&
		$caret.pos == change.endB &&
		$caret.nodeBefore?.type == lineBreak
	) {
		const native = view.domSelection();
		if (native?.anchorNode && native.isCollapsed) {
			native.collapse(native.anchorNode, native.anchorOffset);
		}
	}
}

/**
 * On Android, the input method can correct the word when the user presses Enter. The view waits a
 * moment after a delete, thus it reads the corrected word and the new paragraph as one change.
 * This takes the word, and gives the Enter to its handlers.
 */
function readCorrectedEnter(
	view: EditorView,
	{ start, endA, endB }: { start: number; endA: number; endB: number },
	{ doc, sel, from }: { doc: Node; sel: { anchor: number; head: number } | null; from: number },
	compositionID: number
) {
	const { state, input } = view;
	if (!browser.android || view.composing || input.lastKeyDispatched || !state.selection.empty)
		return false;
	const $from = doc.resolveNoCache(start - from);
	const $to = doc.resolveNoCache(endB - from);
	const $start = state.doc.resolve(start);
	const text = $from.end() - $from.pos;
	if (
		!$from.parent.isTextblock ||
		!$start.parent.isTextblock ||
		$start.end() < endA ||
		$to.parentOffset ||
		(start == endA && !text) ||
		!looksLikeEnter(doc, $from.end(), $to.pos)
	)
		return false;
	const tr = state.tr.replace(start, endA, doc.slice($from.pos, $from.end()));
	tr.setSelection(TextSelection.create(tr.doc, start + text));
	if (compositionID) tr.setMeta('composition', compositionID);
	view.dispatch(tr.scrollIntoView());
	const corrected = view.state;
	const enter = () => {
		if (view.isDestroyed || dispatchKey(view, 'Enter') || view.state != corrected) return;
		// Nothing used the Enter: keep the paragraph of the browser.
		const tr = corrected.tr.replace(start, start + text, doc.slice($from.pos, $to.pos));
		const end = tr.doc.resolve(start + $to.pos - $from.pos);
		view.dispatch(tr.setSelection(Selection.near(end)).scrollIntoView());
	};
	// The browser can still have to move the selection to its new paragraph.
	if (sel && sel.head < endB) setTimeout(enter, 20);
	else enter();
	return true;
}

function resolveSelection(
	view: EditorView,
	doc: Node,
	parsedSel: { anchor: number; head: number }
) {
	if (Math.max(parsedSel.anchor, parsedSel.head) > doc.content.size) return null;
	return selectionBetween(view, doc.resolve(parsedSel.anchor), doc.resolve(parsedSel.head));
}

// Given two same-length, non-empty fragments of inline content,
// determine whether the first could be created from the second by
// removing or adding a single mark type.
function isMarkChange(cur: Fragment, prev: Fragment) {
	const curMarks = cur.firstChild!.marks;
	const prevMarks = prev.firstChild!.marks;
	let added = curMarks;
	let removed = prevMarks;
	let type;
	let mark: Mark | undefined;
	let update;
	for (let i = 0; i < prevMarks.length; i++) added = prevMarks[i].removeFromSet(added);
	for (let i = 0; i < curMarks.length; i++) removed = curMarks[i].removeFromSet(removed);
	if (added.length == 1 && removed.length == 0) {
		mark = added[0];
		type = 'add';
		update = (node: Node) => node.mark(mark!.addToSet(node.marks));
	} else if (added.length == 0 && removed.length == 1) {
		mark = removed[0];
		type = 'remove';
		update = (node: Node) => node.mark(mark!.removeFromSet(node.marks));
	} else {
		return null;
	}
	const updated = [];
	for (let i = 0; i < prev.childCount; i++) updated.push(update(prev.child(i)));
	if (Fragment.from(updated).eq(cur)) return { mark, type };
}

function looksLikeBlockJoin(
	old: Node,
	start: number,
	end: number,
	$newStart: ResolvedPos,
	$newEnd: ResolvedPos
) {
	if (
		// The content must have shrunk
		end - start <= $newEnd.pos - $newStart.pos ||
		// newEnd must point directly at or after the end of the block that newStart points into
		skipClosingAndOpening($newStart, true, false) < $newEnd.pos
	)
		return false;

	const $start = old.resolve(start);

	// Handle the case where, rather than joining blocks, the change just removed an entire block
	if (!$newStart.parent.inlineContent) {
		const after = $start.nodeAfter;
		return after != null && end == start + after.nodeSize;
	}

	// Start must be at the end of a block
	if ($start.parentOffset < $start.parent.content.size || !$start.parent.isTextblock) return false;
	const $next = old.resolve(skipClosingAndOpening($start, true, true));
	// The next textblock must start before end and end near it
	if (
		!$next.parent.isTextblock ||
		$next.pos > end ||
		skipClosingAndOpening($next, true, false) < end
	)
		return false;

	// The fragments after the join point must match
	return $newStart.parent.content.cut($newStart.parentOffset).eq($next.parent.content);
}

function looksLikeEnter(content: Node, from: number, to: number) {
	let newTextlines = 0;
	let newLeaves = 0;
	content.nodesBetween(from, to, (node, pos) => {
		if (node.isTextblock && pos >= from && pos < to) newTextlines++;
		else if (
			node.isText
				? /\S/.test(node.text!.slice(Math.max(0, from - pos), Math.min(node.nodeSize, to - pos)))
				: node.isLeaf
		)
			newLeaves++;
	});
	return newLeaves == 0 && newTextlines == 1;
}

function skipClosingAndOpening($pos: ResolvedPos, fromEnd: boolean, mayOpen: boolean) {
	let depth = $pos.depth;
	let end = fromEnd ? $pos.end() : $pos.pos;
	while (depth > 0 && (fromEnd || $pos.indexAfter(depth) == $pos.node(depth).childCount)) {
		depth--;
		end++;
		fromEnd = false;
	}
	if (mayOpen) {
		let next = $pos.node(depth).maybeChild($pos.indexAfter(depth));
		while (next && !next.isLeaf) {
			next = next.firstChild;
			end++;
		}
	}
	return end;
}

function findDiff(
	a: Fragment,
	b: Fragment,
	pos: number,
	preferredPos: number,
	preferredSide: 'start' | 'end'
) {
	let start = a.findDiffStart(b, pos);
	const lenA = pos + a.size;
	const lenB = pos + b.size;
	if (start == null) return null;
	let { a: endA, b: endB } = a.findDiffEnd(b, lenA, lenB)!;
	if (preferredSide == 'end') {
		const adjust = Math.max(0, start - Math.min(endA, endB));
		preferredPos -= endA + adjust - start;
	}
	if (endA < start && lenA < lenB) {
		const move = preferredPos <= start && preferredPos >= endA ? start - preferredPos : 0;
		start -= move;
		endB = start + (endB - endA);
		endA = start;
	} else if (endB < start) {
		const move = preferredPos <= start && preferredPos >= endB ? start - preferredPos : 0;
		start -= move;
		endA = start + (endA - endB);
		endB = start;
	}
	return { start, endA, endB };
}

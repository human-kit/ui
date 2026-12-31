import {
	findWrapping,
	liftTarget,
	canSplit,
	ReplaceAroundStep,
	canJoin
} from './transform/index.js';
import { Slice, Fragment, NodeType, type Attrs, NodeRange } from './model/index.js';
import {
	type Command,
	type EditorState,
	type Transaction,
	type NodeSelection,
	Selection
} from './state/index.js';

export function wrapInList(listType: NodeType, attrs: Attrs | null = null): Command {
	return function (state: EditorState, dispatch?: (tr: Transaction) => void) {
		const { $from, $to } = state.selection;
		const range = $from.blockRange($to);
		if (!range) return false;
		const tr = dispatch ? state.tr : null;
		if (!wrapRangeInList(tr, range, listType, attrs)) return false;
		if (dispatch) dispatch(tr!.scrollIntoView());
		return true;
	};
}

export function wrapRangeInList(
	tr: Transaction | null,
	range: NodeRange,
	listType: NodeType,
	attrs: Attrs | null = null
) {
	let doJoin = false;
	let outerRange = range;
	const doc = range.$from.doc;
	// This is at the top of an existing list item
	if (
		range.depth >= 2 &&
		range.$from.node(range.depth - 1).type.compatibleContent(listType) &&
		range.startIndex == 0
	) {
		// Don't do anything if this is the top of the list
		if (range.$from.index(range.depth - 1) == 0) return false;
		const $insert = doc.resolve(range.start - 2);
		outerRange = new NodeRange($insert, $insert, range.depth);
		if (range.endIndex < range.parent.childCount)
			range = new NodeRange(range.$from, doc.resolve(range.$to.end(range.depth)), range.depth);
		doJoin = true;
	}
	const wrap = findWrapping(outerRange, listType, attrs, range);
	if (!wrap) return false;
	if (tr) doWrapInList(tr, range, wrap, doJoin, listType);
	return true;
}

function doWrapInList(
	tr: Transaction,
	range: NodeRange,
	wrappers: { type: NodeType; attrs?: Attrs | null }[],
	joinBefore: boolean,
	listType: NodeType
) {
	let content = Fragment.empty;
	for (let i = wrappers.length - 1; i >= 0; i--)
		content = Fragment.from(wrappers[i].type.create(wrappers[i].attrs, content));

	tr.step(
		new ReplaceAroundStep(
			range.start - (joinBefore ? 2 : 0),
			range.end,
			range.start,
			range.end,
			new Slice(content, 0, 0),
			wrappers.length,
			true
		)
	);

	let found = 0;
	for (let i = 0; i < wrappers.length; i++) if (wrappers[i].type == listType) found = i + 1;
	const splitDepth = wrappers.length - found;

	let splitPos = range.start + wrappers.length - (joinBefore ? 2 : 0);
	const parent = range.parent;
	for (let i = range.startIndex, e = range.endIndex, first = true; i < e; i++, first = false) {
		if (!first && splitDepth && canSplit(tr.doc, splitPos, splitDepth)) {
			tr.split(splitPos, splitDepth);
			splitPos += 2 * splitDepth;
		}
		splitPos += parent.child(i).nodeSize;
	}
	return tr;
}

function isItem(itemType: NodeType | readonly NodeType[], type: NodeType) {
	return Array.isArray(itemType) ? itemType.includes(type) : type == itemType;
}

export function splitListItem(
	itemType: NodeType | readonly NodeType[],
	itemAttrs?: Attrs
): Command {
	return function (state: EditorState, dispatch?: (tr: Transaction) => void) {
		const { $from, $to, node } = state.selection as NodeSelection;
		if ((node && node.isBlock) || $from.depth < 2 || !$from.sameParent($to)) return false;
		const grandParent = $from.node(-1);
		if (!isItem(itemType, grandParent.type)) return false;
		if ($from.parent.content.size == 0 && $from.node(-1).childCount == $from.indexAfter(-1)) {
			// In an empty block. If this is a nested list, the wrapping
			// list item should be split. Otherwise, bail out and let next
			// command handle lifting.
			if (
				$from.depth == 3 ||
				!isItem(itemType, $from.node(-3).type) ||
				$from.index(-2) != $from.node(-2).childCount - 1
			)
				return false;
			if (dispatch) {
				let wrap = Fragment.empty;
				const depthBefore = $from.index(-1) ? 1 : $from.index(-2) ? 2 : 3;
				// Build a fragment containing empty versions of the structure
				// from the outer list item to the parent node of the cursor
				for (let d = $from.depth - depthBefore; d >= $from.depth - 3; d--)
					wrap = Fragment.from($from.node(d).copy(wrap));
				const depthAfter =
					$from.indexAfter(-1) < $from.node(-2).childCount
						? 1
						: $from.indexAfter(-2) < $from.node(-3).childCount
							? 2
							: 3;
				// Add a second list item with an empty default start node
				wrap = wrap.append(Fragment.from($from.node(-3).type.createAndFill()));
				const start = $from.before($from.depth - (depthBefore - 1));
				const tr = state.tr.replace(
					start,
					$from.after(-depthAfter),
					new Slice(wrap, 4 - depthBefore, 0)
				);
				let sel = -1;
				tr.doc.nodesBetween(start, tr.doc.content.size, (node, pos) => {
					if (sel > -1) return false;
					if (node.isTextblock && node.content.size == 0) sel = pos + 1;
				});
				if (sel > -1) tr.setSelection(Selection.near(tr.doc.resolve(sel)));
				dispatch(tr.scrollIntoView());
			}
			return true;
		}
		const nextType = $to.pos == $from.end() ? grandParent.contentMatchAt(0).defaultType : null;
		const tr = state.tr.delete($from.pos, $to.pos);
		const types =
			nextType || itemAttrs
				? [
						itemAttrs ? { type: grandParent.type, attrs: itemAttrs } : null,
						nextType ? { type: nextType } : null
					]
				: undefined;
		if (!canSplit(tr.doc, $from.pos, 2, types)) return false;
		if (dispatch) dispatch(tr.split($from.pos, 2, types).scrollIntoView());
		return true;
	};
}

export function liftListItem(itemType: NodeType | readonly NodeType[]): Command {
	return function (state: EditorState, dispatch?: (tr: Transaction) => void) {
		const { $from, $to } = state.selection;
		const range = $from.blockRange(
			$to,
			(node) => node.childCount > 0 && isItem(itemType, node.firstChild!.type)
		);
		if (!range) return false;
		if (!dispatch) return true;
		if (isItem(itemType, $from.node(range.depth - 1).type))
			// Inside a parent list
			return liftToOuterList(state, dispatch, range);
		else
			// Outer list node
			return liftOutOfList(state, dispatch, range);
	};
}

function liftToOuterList(
	state: EditorState,
	dispatch: (tr: Transaction) => void,
	range: NodeRange
) {
	const tr = state.tr;
	const end = range.end;
	const endOfList = range.$to.end(range.depth);
	const itemType = range.parent.child(range.endIndex - 1).type;
	if (end < endOfList) {
		// There are siblings after the lifted items, which must become
		// children of the last item
		tr.step(
			new ReplaceAroundStep(
				end - 1,
				endOfList,
				end,
				endOfList,
				new Slice(Fragment.from(itemType.create(null, range.parent.copy())), 1, 0),
				1,
				true
			)
		);
		range = new NodeRange(tr.doc.resolve(range.$from.pos), tr.doc.resolve(endOfList), range.depth);
	}
	const target = liftTarget(range);
	if (target == null) return false;
	tr.lift(range, target);
	const $after = tr.doc.resolve(tr.mapping.map(end, -1) - 1);
	if (canJoin(tr.doc, $after.pos) && $after.nodeBefore!.type == $after.nodeAfter!.type)
		tr.join($after.pos);
	dispatch(tr.scrollIntoView());
	return true;
}

function liftOutOfList(state: EditorState, dispatch: (tr: Transaction) => void, range: NodeRange) {
	const tr = state.tr;
	const list = range.parent;
	// Merge the list items into a single big item
	for (let pos = range.end, i = range.endIndex - 1, e = range.startIndex; i > e; i--) {
		pos -= list.child(i).nodeSize;
		tr.delete(pos - 1, pos + 1);
	}
	const $start = tr.doc.resolve(range.start);
	const item = $start.nodeAfter!;
	if (tr.mapping.map(range.end) != range.start + $start.nodeAfter!.nodeSize) return false;
	const atStart = range.startIndex == 0;
	const atEnd = range.endIndex == list.childCount;
	const parent = $start.node(-1);
	const indexBefore = $start.index(-1);
	if (
		!parent.canReplace(
			indexBefore + (atStart ? 0 : 1),
			indexBefore + 1,
			item.content.append(atEnd ? Fragment.empty : Fragment.from(list))
		)
	)
		return false;
	const start = $start.pos;
	const end = start + item.nodeSize;
	// Strip off the surrounding list. At the sides where we're not at
	// the end of the list, the existing list is closed. At sides where
	// this is the end, it is overwritten to its end.
	tr.step(
		new ReplaceAroundStep(
			start - (atStart ? 1 : 0),
			end + (atEnd ? 1 : 0),
			start + 1,
			end - 1,
			new Slice(
				(atStart ? Fragment.empty : Fragment.from(list.copy(Fragment.empty))).append(
					atEnd ? Fragment.empty : Fragment.from(list.copy(Fragment.empty))
				),
				atStart ? 0 : 1,
				atEnd ? 0 : 1
			),
			atStart ? 0 : 1
		)
	);
	dispatch(tr.scrollIntoView());
	return true;
}

export function sinkListItem(itemType: NodeType | readonly NodeType[]): Command {
	return function (state, dispatch) {
		const { $from, $to } = state.selection;
		const range = $from.blockRange(
			$to,
			(node) => node.childCount > 0 && isItem(itemType, node.firstChild!.type)
		);
		if (!range) return false;
		const startIndex = range.startIndex;
		if (startIndex == 0) return false;
		const parent = range.parent;
		const nodeBefore = parent.child(startIndex - 1);
		if (!isItem(itemType, nodeBefore.type)) return false;

		if (dispatch) {
			const nestedBefore = nodeBefore.lastChild && nodeBefore.lastChild.type == parent.type;
			const inner = Fragment.from(
				nestedBefore ? nodeBefore.lastChild!.lastChild!.type.create() : null
			);
			const slice = new Slice(
				Fragment.from(nodeBefore.type.create(null, Fragment.from(parent.type.create(null, inner)))),
				nestedBefore ? 3 : 1,
				0
			);
			const before = range.start;
			const after = range.end;
			dispatch(
				state.tr
					.step(
						new ReplaceAroundStep(
							before - (nestedBefore ? 3 : 1),
							after,
							before,
							after,
							slice,
							1,
							true
						)
					)
					.scrollIntoView()
			);
		}
		return true;
	};
}

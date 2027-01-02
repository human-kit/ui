import {
	canJoin,
	findWrapping,
	liftTarget,
	canSplit,
	ReplaceStep,
	ReplaceAroundStep,
	replaceStep
} from './transform/index.js';
import {
	Slice,
	Fragment,
	type Node,
	type NodeType,
	type Attrs,
	type MarkType,
	type ResolvedPos,
	type ContentMatch
} from './model/index.js';
import {
	Selection,
	type EditorState,
	type Transaction,
	TextSelection,
	NodeSelection,
	SelectionRange,
	AllSelection,
	type Command,
	isTextSelection,
	isNodeSelection,
	isAllSelection
} from './state/index.js';
import type { EditorView } from './view/index.js';

export const deleteSelection: Command = (state, dispatch) => {
	if (state.selection.empty) return false;
	if (dispatch) dispatch(state.tr.deleteSelection().scrollIntoView());
	return true;
};

function atBlockStart(state: EditorState, view?: EditorView): ResolvedPos | null {
	const { $cursor } = state.selection as TextSelection;
	if (!$cursor || (view ? !view.endOfTextblock('backward', state) : $cursor.parentOffset > 0))
		return null;
	return $cursor;
}

export const joinBackward: Command = (state, dispatch, view) => {
	const $cursor = atBlockStart(state, view);
	if (!$cursor) return false;

	const $cut = findCutBefore($cursor);

	// If there is no node before this, try to lift
	if (!$cut) {
		const range = $cursor.blockRange();
		const target = range && liftTarget(range);
		if (target == null) return false;
		if (dispatch) dispatch(state.tr.lift(range!, target).scrollIntoView());
		return true;
	}

	const before = $cut.nodeBefore!;
	// Apply the joining algorithm
	if (deleteBarrier(state, $cut, dispatch, -1)) return true;

	// If the node below has no content and the node above is
	// selectable, delete the node below and select the one above.
	if (
		$cursor.parent.content.size == 0 &&
		(textblockAt(before, 'end') || NodeSelection.isSelectable(before))
	) {
		for (let depth = $cursor.depth; ; depth--) {
			const delStep = replaceStep(
				state.doc,
				$cursor.before(depth),
				$cursor.after(depth),
				Slice.empty
			);
			if (
				delStep &&
				(delStep as ReplaceStep).slice.size <
					(delStep as ReplaceStep).to - (delStep as ReplaceStep).from
			) {
				if (dispatch) {
					const tr = state.tr.step(delStep);
					tr.setSelection(
						textblockAt(before, 'end')
							? Selection.findFrom(tr.doc.resolve(tr.mapping.map($cut.pos, -1)), -1)!
							: NodeSelection.create(tr.doc, $cut.pos - before.nodeSize)
					);
					dispatch(tr.scrollIntoView());
				}
				return true;
			}
			if (depth == 1 || $cursor.node(depth - 1).childCount > 1) break;
		}
	}

	// If the node before is an atom, delete it
	if (before.isAtom && $cut.depth == $cursor.depth - 1) {
		if (dispatch) dispatch(state.tr.delete($cut.pos - before.nodeSize, $cut.pos).scrollIntoView());
		return true;
	}

	return false;
};

function textblockAt(node: Node, side: 'start' | 'end', only = false) {
	for (
		let scan: Node | null = node;
		scan;
		scan = side == 'start' ? scan.firstChild : scan.lastChild
	) {
		if (scan.isTextblock) return true;
		if (only && scan.childCount != 1) return false;
	}
	return false;
}

export const selectNodeBackward: Command = (state, dispatch, view) => {
	const { $head, empty } = state.selection;
	let $cut: ResolvedPos | null = $head;
	if (!empty) return false;

	if ($head.parent.isTextblock) {
		if (view ? !view.endOfTextblock('backward', state) : $head.parentOffset > 0) return false;
		$cut = findCutBefore($head);
	}
	const node = $cut && $cut.nodeBefore;
	if (!node || !NodeSelection.isSelectable(node)) return false;
	if (dispatch)
		dispatch(
			state.tr
				.setSelection(NodeSelection.create(state.doc, $cut!.pos - node.nodeSize))
				.scrollIntoView()
		);
	return true;
};

function findCutBefore($pos: ResolvedPos): ResolvedPos | null {
	if (!$pos.parent.type.spec.isolating)
		for (let i = $pos.depth - 1; i >= 0; i--) {
			if ($pos.index(i) > 0) return $pos.doc.resolve($pos.before(i + 1));
			if ($pos.node(i).type.spec.isolating) break;
		}
	return null;
}

function atBlockEnd(state: EditorState, view?: EditorView): ResolvedPos | null {
	const { $cursor } = state.selection as TextSelection;
	if (
		!$cursor ||
		(view
			? !view.endOfTextblock('forward', state)
			: $cursor.parentOffset < $cursor.parent.content.size)
	)
		return null;
	return $cursor;
}

export const joinForward: Command = (state, dispatch, view) => {
	const $cursor = atBlockEnd(state, view);
	if (!$cursor) return false;

	const $cut = findCutAfter($cursor);
	// If there is no node after this, there's nothing to do
	if (!$cut) return false;

	const after = $cut.nodeAfter!;
	// Try the joining algorithm
	if (deleteBarrier(state, $cut, dispatch, 1)) return true;

	// If the node above has no content and the node below is
	// selectable, delete the node above and select the one below.
	if (
		$cursor.parent.content.size == 0 &&
		(textblockAt(after, 'start') || NodeSelection.isSelectable(after))
	) {
		const delStep = replaceStep(state.doc, $cursor.before(), $cursor.after(), Slice.empty);
		if (
			delStep &&
			(delStep as ReplaceStep).slice.size <
				(delStep as ReplaceStep).to - (delStep as ReplaceStep).from
		) {
			if (dispatch) {
				const tr = state.tr.step(delStep);
				tr.setSelection(
					textblockAt(after, 'start')
						? Selection.findFrom(tr.doc.resolve(tr.mapping.map($cut.pos)), 1)!
						: NodeSelection.create(tr.doc, tr.mapping.map($cut.pos))
				);
				dispatch(tr.scrollIntoView());
			}
			return true;
		}
	}

	// If the next node is an atom, delete it
	if (after.isAtom && $cut.depth == $cursor.depth - 1) {
		if (dispatch) dispatch(state.tr.delete($cut.pos, $cut.pos + after.nodeSize).scrollIntoView());
		return true;
	}

	return false;
};

export const selectNodeForward: Command = (state, dispatch, view) => {
	const { $head, empty } = state.selection;
	let $cut: ResolvedPos | null = $head;
	if (!empty) return false;
	if ($head.parent.isTextblock) {
		if (
			view ? !view.endOfTextblock('forward', state) : $head.parentOffset < $head.parent.content.size
		)
			return false;
		$cut = findCutAfter($head);
	}
	const node = $cut && $cut.nodeAfter;
	if (!node || !NodeSelection.isSelectable(node)) return false;
	if (dispatch)
		dispatch(state.tr.setSelection(NodeSelection.create(state.doc, $cut!.pos)).scrollIntoView());
	return true;
};

function findCutAfter($pos: ResolvedPos) {
	if (!$pos.parent.type.spec.isolating)
		for (let i = $pos.depth - 1; i >= 0; i--) {
			const parent = $pos.node(i);
			if ($pos.index(i) + 1 < parent.childCount) return $pos.doc.resolve($pos.after(i + 1));
			if (parent.type.spec.isolating) break;
		}
	return null;
}

export const lift: Command = (state, dispatch) => {
	const { $from, $to } = state.selection;
	const range = $from.blockRange($to);
	const target = range && liftTarget(range);
	if (target == null) return false;
	if (dispatch) dispatch(state.tr.lift(range!, target).scrollIntoView());
	return true;
};

export const newlineInCode: Command = (state, dispatch) => {
	const { $head, $anchor } = state.selection;
	if (!$head.parent.type.spec.code || !$head.sameParent($anchor)) return false;
	if (dispatch) dispatch(state.tr.insertText('\n').scrollIntoView());
	return true;
};

function defaultBlockAt(match: ContentMatch) {
	for (let i = 0; i < match.edgeCount; i++) {
		const { type } = match.edge(i);
		if (type.isTextblock && !type.hasRequiredAttrs()) return type;
	}
	return null;
}

export const exitCode: Command = (state, dispatch) => {
	const { $head, $anchor } = state.selection;
	if (!$head.parent.type.spec.code || !$head.sameParent($anchor)) return false;
	const above = $head.node(-1);
	const after = $head.indexAfter(-1);
	const type = defaultBlockAt(above.contentMatchAt(after));
	if (!type || !above.canReplaceWith(after, after, type)) return false;
	if (dispatch) {
		const pos = $head.after();
		const tr = state.tr.replaceWith(pos, pos, type.createAndFill()!);
		tr.setSelection(Selection.near(tr.doc.resolve(pos), 1));
		dispatch(tr.scrollIntoView());
	}
	return true;
};

export const createParagraphNear: Command = (state, dispatch) => {
	const sel = state.selection;
	const { $from, $to } = sel;
	if (isAllSelection(sel) || $from.parent.inlineContent || $to.parent.inlineContent) return false;
	const type = defaultBlockAt($to.parent.contentMatchAt($to.indexAfter()));
	if (!type || !type.isTextblock) return false;
	if (dispatch) {
		const side = (!$from.parentOffset && $to.index() < $to.parent.childCount ? $from : $to).pos;
		const tr = state.tr.insert(side, type.createAndFill()!);
		tr.setSelection(TextSelection.create(tr.doc, side + 1));
		dispatch(tr.scrollIntoView());
	}
	return true;
};

export const liftEmptyBlock: Command = (state, dispatch) => {
	const { $cursor } = state.selection as TextSelection;
	if (!$cursor || $cursor.parent.content.size) return false;
	if ($cursor.depth > 1 && $cursor.after() != $cursor.end(-1)) {
		const before = $cursor.before();
		if (canSplit(state.doc, before)) {
			if (dispatch) dispatch(state.tr.split(before).scrollIntoView());
			return true;
		}
	}
	const range = $cursor.blockRange();
	const target = range && liftTarget(range);
	if (target == null) return false;
	if (dispatch) dispatch(state.tr.lift(range!, target).scrollIntoView());
	return true;
};

export const splitBlock: Command = (state, dispatch) => {
	if (isNodeSelection(state.selection) && state.selection.node.isBlock) {
		const { $from } = state.selection;
		if (!$from.parentOffset || !canSplit(state.doc, $from.pos)) return false;
		if (dispatch) dispatch(state.tr.split($from.pos).scrollIntoView());
		return true;
	}

	if (!state.selection.$from.depth) return false;
	const tr = state.tr;
	if (
		!state.selection.empty &&
		(isTextSelection(state.selection) || isAllSelection(state.selection))
	)
		tr.deleteSelection();
	const { $from } = tr.selection;
	const mapFrom = tr.steps.length;
	const types: (null | { type: NodeType; attrs?: Attrs | null })[] = [];
	let splitDepth;
	let deflt;
	let atEnd = false;
	let atStart = false;
	for (let d = $from.depth; ; d--) {
		const node = $from.node(d);
		if (node.isBlock) {
			atEnd = $from.end(d) == $from.pos + ($from.depth - d);
			atStart = $from.start(d) == $from.pos - ($from.depth - d);
			deflt = defaultBlockAt($from.node(d - 1).contentMatchAt($from.indexAfter(d - 1)));
			types.unshift(atEnd && deflt ? { type: deflt } : null);
			splitDepth = d;
			break;
		} else {
			if (d == 1) return false;
			types.unshift(null);
		}
	}

	const splitPos = $from.pos;
	let can = canSplit(tr.doc, splitPos, types.length, types);
	if (!can) {
		types[0] = deflt ? { type: deflt } : null;
		can = canSplit(tr.doc, splitPos, types.length, types);
	}
	if (!can) return false;
	tr.split(splitPos, types.length, types);
	if (!atEnd && atStart && $from.node(splitDepth).type != deflt) {
		const mapping = tr.mapping.slice(mapFrom);
		const first = mapping.map($from.before(splitDepth));
		const $first = tr.doc.resolve(first);
		if (
			deflt &&
			$from.node(splitDepth - 1).canReplaceWith($first.index(), $first.index() + 1, deflt)
		)
			tr.setNodeMarkup(mapping.map($from.before(splitDepth)), deflt);
	}
	if (dispatch) dispatch(tr.scrollIntoView());
	return true;
};

export const selectAll: Command = (state, dispatch) => {
	if (dispatch) dispatch(state.tr.setSelection(new AllSelection(state.doc)));
	return true;
};

function joinMaybeClear(
	state: EditorState,
	$pos: ResolvedPos,
	dispatch: ((tr: Transaction) => void) | undefined
) {
	const before = $pos.nodeBefore;
	const after = $pos.nodeAfter;
	const index = $pos.index();
	if (!before || !after || !before.type.compatibleContent(after.type)) return false;
	if (!before.content.size && $pos.parent.canReplace(index - 1, index)) {
		if (dispatch) dispatch(state.tr.delete($pos.pos - before.nodeSize, $pos.pos).scrollIntoView());
		return true;
	}
	if (
		!$pos.parent.canReplace(index, index + 1) ||
		!(after.isTextblock || canJoin(state.doc, $pos.pos))
	)
		return false;
	if (dispatch) dispatch(state.tr.join($pos.pos).scrollIntoView());
	return true;
}

function deleteBarrier(
	state: EditorState,
	$cut: ResolvedPos,
	dispatch: ((tr: Transaction) => void) | undefined,
	dir: number
) {
	const before = $cut.nodeBefore!;
	const after = $cut.nodeAfter!;
	let conn;
	let match;
	const isolated = before.type.spec.isolating || after.type.spec.isolating;
	if (!isolated && joinMaybeClear(state, $cut, dispatch)) return true;

	const canDelAfter = !isolated && $cut.parent.canReplace($cut.index(), $cut.index() + 1);
	if (
		canDelAfter &&
		(conn = (match = before.contentMatchAt(before.childCount)).findWrapping(after.type)) &&
		match.matchType(conn[0] || after.type)!.validEnd
	) {
		if (dispatch) {
			const end = $cut.pos + after.nodeSize;
			let wrap = Fragment.empty;
			for (let i = conn.length - 1; i >= 0; i--) wrap = Fragment.from(conn[i].create(null, wrap));
			wrap = Fragment.from(before.copy(wrap));
			const tr = state.tr.step(
				new ReplaceAroundStep(
					$cut.pos - 1,
					end,
					$cut.pos,
					end,
					new Slice(wrap, 1, 0),
					conn.length,
					true
				)
			);
			const $joinAt = tr.doc.resolve(end + 2 * conn.length);
			if (
				$joinAt.nodeAfter &&
				$joinAt.nodeAfter.type == before.type &&
				canJoin(tr.doc, $joinAt.pos)
			)
				tr.join($joinAt.pos);
			dispatch(tr.scrollIntoView());
		}
		return true;
	}

	const selAfter =
		after.type.spec.isolating || (dir > 0 && isolated) ? null : Selection.findFrom($cut, 1);
	const range = selAfter && selAfter.$from.blockRange(selAfter.$to);
	const target = range && liftTarget(range);
	if (target != null && target >= $cut.depth) {
		if (dispatch) dispatch(state.tr.lift(range!, target).scrollIntoView());
		return true;
	}

	if (canDelAfter && textblockAt(after, 'start', true) && textblockAt(before, 'end')) {
		let at = before;
		const wrap = [];
		for (;;) {
			wrap.push(at);
			if (at.isTextblock) break;
			at = at.lastChild!;
		}
		let afterText = after;
		let afterDepth = 1;
		for (; !afterText.isTextblock; afterText = afterText.firstChild!) afterDepth++;
		if (at.canReplace(at.childCount, at.childCount, afterText.content)) {
			if (dispatch) {
				let end = Fragment.empty;
				for (let i = wrap.length - 1; i >= 0; i--) end = Fragment.from(wrap[i].copy(end));
				const tr = state.tr.step(
					new ReplaceAroundStep(
						$cut.pos - wrap.length,
						$cut.pos + after.nodeSize,
						$cut.pos + afterDepth,
						$cut.pos + after.nodeSize - afterDepth,
						new Slice(end, wrap.length, 0),
						0,
						true
					)
				);
				dispatch(tr.scrollIntoView());
			}
			return true;
		}
	}

	return false;
}

function selectTextblockSide(side: number): Command {
	return function (state, dispatch) {
		const sel = state.selection;
		const $pos = side < 0 ? sel.$from : sel.$to;
		let depth = $pos.depth;
		while ($pos.node(depth).isInline) {
			if (!depth) return false;
			depth--;
		}
		if (!$pos.node(depth).isTextblock) return false;
		if (dispatch)
			dispatch(
				state.tr.setSelection(
					TextSelection.create(state.doc, side < 0 ? $pos.start(depth) : $pos.end(depth))
				)
			);
		return true;
	};
}

export const selectTextblockStart = selectTextblockSide(-1);

export const selectTextblockEnd = selectTextblockSide(1);

// Parameterized commands

export function wrapIn(nodeType: NodeType, attrs: Attrs | null = null): Command {
	return function (state, dispatch) {
		const { $from, $to } = state.selection;
		const range = $from.blockRange($to);
		const wrapping = range && findWrapping(range, nodeType, attrs);
		if (!wrapping) return false;
		if (dispatch) dispatch(state.tr.wrap(range!, wrapping).scrollIntoView());
		return true;
	};
}

export function setBlockType(nodeType: NodeType, attrs: Attrs | null = null): Command {
	return function (state, dispatch) {
		let applicable = false;
		for (let i = 0; i < state.selection.ranges.length && !applicable; i++) {
			const {
				$from: { pos: from },
				$to: { pos: to }
			} = state.selection.ranges[i];
			state.doc.nodesBetween(from, to, (node, pos) => {
				if (applicable) return false;
				if (!node.isTextblock || node.hasMarkup(nodeType, attrs)) return;
				if (node.type == nodeType) {
					applicable = true;
				} else {
					const $pos = state.doc.resolve(pos);
					const index = $pos.index();
					applicable = $pos.parent.canReplaceWith(index, index + 1, nodeType);
				}
			});
		}
		if (!applicable) return false;
		if (dispatch) {
			const tr = state.tr;
			for (let i = 0; i < state.selection.ranges.length; i++) {
				const {
					$from: { pos: from },
					$to: { pos: to }
				} = state.selection.ranges[i];
				tr.setBlockType(from, to, nodeType, attrs);
			}
			dispatch(tr.scrollIntoView());
		}
		return true;
	};
}

function markApplies(doc: Node, ranges: readonly SelectionRange[], type: MarkType): boolean {
	return ranges.some(({ $from, $to }) => {
		let can = $from.depth === 0 && doc.inlineContent && doc.type.allowsMarkType(type);
		doc.nodesBetween($from.pos, $to.pos, (node) => {
			if (can) return false;
			can = node.inlineContent && node.type.allowsMarkType(type);
		});
		return can;
	});
}

/** Adds or removes the mark over the selection, or in the stored marks at a caret. */
export function toggleMark(markType: MarkType, attrs: Attrs | null = null): Command {
	return (state, dispatch) => {
		const { empty, $cursor, ranges } = state.selection as TextSelection;
		if ((empty && !$cursor) || !markApplies(state.doc, ranges, markType)) return false;
		if (!dispatch) return true;
		const tr = state.tr;
		if ($cursor) {
			dispatch(
				markType.isInSet(state.storedMarks || $cursor.marks())
					? tr.removeStoredMark(markType)
					: tr.addStoredMark(markType.create(attrs))
			);
			return true;
		}
		const add = !ranges.some(({ $from, $to }) =>
			state.doc.rangeHasMark($from.pos, $to.pos, markType)
		);
		for (const { $from, $to } of ranges) {
			if (!add) {
				tr.removeMark($from.pos, $to.pos, markType);
				continue;
			}
			// The spaces at the ends of the selection do not take the mark.
			let from = $from.pos;
			let to = $to.pos;
			const spaceStart = /^\s*/.exec($from.nodeAfter?.text ?? '')![0].length;
			const spaceEnd = /\s*$/.exec($to.nodeBefore?.text ?? '')![0].length;
			if (from + spaceStart < to) {
				from += spaceStart;
				to -= spaceEnd;
			}
			tr.addMark(from, to, markType.create(attrs));
		}
		dispatch(tr.scrollIntoView());
		return true;
	};
}

export function chainCommands(...commands: readonly Command[]): Command {
	return function (state, dispatch, view) {
		for (let i = 0; i < commands.length; i++) if (commands[i](state, dispatch, view)) return true;
		return false;
	};
}

const backspace = chainCommands(deleteSelection, joinBackward, selectNodeBackward);
const del = chainCommands(deleteSelection, joinForward, selectNodeForward);

const pcBaseKeymap: { [key: string]: Command } = {
	Enter: chainCommands(newlineInCode, createParagraphNear, liftEmptyBlock, splitBlock),
	'Mod-Enter': exitCode,
	Backspace: backspace,
	'Mod-Backspace': backspace,
	'Shift-Backspace': backspace,
	Delete: del,
	'Mod-Delete': del,
	'Mod-a': selectAll
};

const macBaseKeymap: { [key: string]: Command } = {
	'Ctrl-h': pcBaseKeymap['Backspace'],
	'Alt-Backspace': pcBaseKeymap['Mod-Backspace'],
	'Ctrl-d': pcBaseKeymap['Delete'],
	'Ctrl-Alt-Backspace': pcBaseKeymap['Mod-Delete'],
	'Alt-Delete': pcBaseKeymap['Mod-Delete'],
	'Alt-d': pcBaseKeymap['Mod-Delete'],
	'Ctrl-a': selectTextblockStart,
	'Ctrl-e': selectTextblockEnd
};
Object.assign(macBaseKeymap, pcBaseKeymap);

const mac = typeof navigator !== 'undefined' && /Mac|iP(hone|[oa]d)/.test(navigator.platform);

export const baseKeymap: { [key: string]: Command } = mac ? macBaseKeymap : pcBaseKeymap;

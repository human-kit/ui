import { setBlockType, toggleMark, wrapIn } from '../../internal/editor/commands.js';
import { ownHistoryEvent, redo, undo } from '../../internal/editor/history.js';
import type {
	Mark,
	MarkType,
	Node as ProseMirrorNode,
	NodeType
} from '../../internal/editor/model/index.js';
import { liftListItem, sinkListItem, wrapInList } from '../../internal/editor/lists.js';
import {
	isAllSelection,
	TextSelection,
	EditorState,
	type Command,
	type Selection,
	type Transaction
} from '../../internal/editor/state/index.js';
import { liftTarget } from '../../internal/editor/transform/index.js';
import {
	isPastedLink,
	isUrl,
	linkText,
	sanitizeImageUrl,
	sanitizeLinkUrl,
	withLinkProtocol
} from './url.js';

/** The marks that a `Composer.Toggle` can toggle. */
export type ComposerMarkToggle = 'bold' | 'italic' | 'strike' | 'code';

/** The block types that a `Composer.Toggle` can toggle. */
export type ComposerNodeToggle = 'bulletList' | 'orderedList' | 'blockquote' | 'codeBlock';

/** The names of the built-in commands. */
export type ComposerCommandName =
	| ComposerMarkToggle
	| ComposerNodeToggle
	| 'paragraph'
	| 'hardBreak'
	| 'undo'
	| 'redo'
	| 'unlink'
	| 'sinkListItem'
	| 'liftListItem';

/** A command with its state: whether it applies here, and whether it is on. */
export type ComposerCommand = {
	/** Runs the command. Without `dispatch` it only tells whether it can run. */
	run: Command;
	/** Whether the command is on at the selection. `undefined` for a command with no on state. */
	isActive?: (state: EditorState) => boolean;
};

/** Whether the mark is on at the selection: in the stored marks, or over any of the range. */
export function isMarkActive(state: EditorState, type: MarkType): boolean {
	const { from, $from, to, empty } = state.selection;
	if (empty) return !!type.isInSet(state.storedMarks || $from.marks());
	return state.doc.rangeHasMark(from, to, type);
}

/**
 * The selection from its first place in text to its last. "Select all" selects the document
 * itself, whose ends are in no block: read as it is, no list or quote would ever be on.
 */
function textRange({ doc, selection }: EditorState): Selection {
	if (!isAllSelection(selection)) return selection;
	return TextSelection.between(doc.resolve(0), doc.resolve(doc.content.size));
}

/** The depth of the nearest node of one of the types that holds all of the selection, or -1. */
function ancestorDepth(state: EditorState, types: NodeType[]): number {
	const { $from, $to } = textRange(state);
	for (let depth = $from.sharedDepth($to.pos); depth > 0; depth--) {
		if (types.includes($from.node(depth).type)) return depth;
	}
	return -1;
}

/**
 * Whether the block type is on: a text block of the selection has it, and no other one can take
 * it. The first paragraph of a list item stays a paragraph.
 */
function isBlockOn(state: EditorState, type: NodeType): boolean {
	const { from, to } = textRange(state);
	let has = false;
	let other = false;
	state.doc.nodesBetween(from, to, (node, _pos, parent, index) => {
		if (!node.isTextblock) return !other;
		if (node.type === type) has = true;
		// Asked one time: the answer reads all the blocks before this one.
		else if (!other && parent!.canReplaceWith(index, index + 1, type)) other = true;
		return false;
	});
	return has && !other;
}

/** Whether each text block of the selection has the type. */
function isAllOfType(state: EditorState, type: NodeType): boolean {
	const { from, to } = textRange(state);
	let all = true;
	state.doc.nodesBetween(from, to, (node) => {
		if (node.isTextblock && node.type !== type) all = false;
		return all;
	});
	return all;
}

/** Whether the selection is in code: the stored marks, or all of the text of the range. */
function isAllCode(state: EditorState, code: MarkType): boolean {
	const { from, to, empty } = state.selection;
	if (empty) return isMarkActive(state, code);
	let inCode = false;
	let other = false;
	state.doc.nodesBetween(from, to, (node) => {
		if (!node.isText) return;
		if (code.isInSet(node.marks)) inCode = true;
		else other = true;
	});
	return inCode && !other;
}

function listTypes({ schema }: EditorState): NodeType[] {
	return [schema.nodes.bulletList, schema.nodes.orderedList].filter(Boolean);
}

/** The nearest list that holds all of the selection. */
function selectedList(state: EditorState): ProseMirrorNode | null {
	const depth = ancestorDepth(state, listTypes(state));
	return depth === -1 ? null : textRange(state).$from.node(depth);
}

function toggleList(type: NodeType): Command {
	return (state, dispatch) => {
		const itemType = state.schema.nodes.listItem;
		if (!itemType) return false;
		if (joinAsList(type)(state, dispatch)) return true;
		if (listWithoutWrappers(type)(state, dispatch)) return true;
		// The list commands read the selection of the state, thus they get one with its ends in text.
		// The selection of the user stays.
		const inText = (command: Command) =>
			command(
				state.apply(state.tr.setSelection(textRange(state))),
				dispatch && ((tr) => dispatch(tr.setSelection(state.selection.map(tr.doc, tr.mapping))))
			);
		const { $from } = textRange(state);
		let depth = $from.depth;
		while (depth > 0 && !listTypes(state).includes($from.node(depth).type)) depth--;
		const list = depth > 0 ? $from.node(depth) : null;
		// Also a list that starts in an item of the other kind: the lift then takes both.
		if (selectedList(state)?.type === type || list?.type === type) {
			return inText(liftListItem(itemType));
		}
		if (list) {
			// The other kind of list: change the type of the list and keep its items.
			if (!type.validContent(list.content)) return false;
			if (dispatch) dispatch(state.tr.setNodeMarkup($from.before(depth), type).scrollIntoView());
			return true;
		}
		return inText(wrapInList(type));
	};
}

/** Lists and paragraphs next to each other in the selection become one list of the type. */
function joinAsList(type: NodeType): Command {
	return (state, dispatch) => {
		const { paragraph, listItem } = state.schema.nodes;
		const lists = listTypes(state);
		const { $from, $to } = textRange(state);
		const range = $from.blockRange($to);
		if (!range || range.parent.type === listItem) return false;
		const count = range.endIndex - range.startIndex;
		const blocks = Array.from({ length: count }, (_, i) =>
			range.parent.child(range.startIndex + i)
		);
		if (count < 2 || !blocks.some((block) => lists.includes(block.type))) return false;
		if (!blocks.every((block) => lists.includes(block.type) || block.type === paragraph)) {
			return false;
		}
		// A list of the type with a number of its own gives it to the joined list. Two of them stay
		// apart: a number would be lost.
		const own = blocks.filter((block) => block.type === type && !block.hasMarkup(type));
		if (own.length > 1) return false;
		if (!dispatch) return true;
		const tr = state.tr;
		// From the last block: the positions of the blocks before it then stay.
		let pos = range.end;
		for (const block of blocks.reverse()) {
			pos -= block.nodeSize;
			if (block.type === paragraph) {
				const inner = tr.doc.resolve(pos + 1).blockRange(tr.doc.resolve(pos + block.nodeSize - 1))!;
				tr.wrap(inner, [{ type }, { type: listItem }]);
			} else if (block.type !== type) {
				tr.setNodeMarkup(pos, type);
			}
		}
		for (let i = 1; i < count; i++) tr.join(range.start + tr.doc.nodeAt(range.start)!.nodeSize);
		if (own.length) tr.setNodeMarkup(range.start, type, own[0].attrs);
		dispatch(tr.scrollIntoView());
		return true;
	};
}

/**
 * A list item starts with a paragraph, thus a quote or a code block cannot be the first block of
 * one. When the selected blocks start with one, or with a list that has one after it, they leave
 * their quotes and code blocks, and one list takes them.
 */
function listWithoutWrappers(type: NodeType): Command {
	return (state, dispatch) => {
		const { paragraph, listItem, blockquote, codeBlock } = state.schema.nodes;
		const selection = textRange(state);
		const range = selection.$from.blockRange(selection.$to);
		if (!range || range.parent.type === listItem) return false;
		// One block with a caret or some of its text in it keeps its form: "Select all" says more.
		if (range.endIndex - range.startIndex < 2 && !isAllSelection(state.selection)) return false;
		const wraps = (node: ProseMirrorNode) => node.type === blockquote || node.type === codeBlock;
		const blocks = Array.from({ length: range.endIndex - range.startIndex }, (_, i) =>
			range.parent.child(range.startIndex + i)
		);
		if (blocks[0].type === paragraph || !blocks.some(wraps)) return false;
		const tr = state.tr.setSelection(selection);
		// A quote in a quote comes out on the next round.
		for (let again = true; again;) {
			again = false;
			const { $from, $to, from, to } = tr.selection;
			const at = $from.blockRange($to)!;
			let pos = at.end;
			// From the last block: the positions of the blocks before it then stay.
			for (let i = at.endIndex - 1; i >= at.startIndex; i--) {
				const block = at.parent.child(i);
				pos -= block.nodeSize;
				if (block.type === codeBlock) {
					tr.setBlockType(pos, pos + block.nodeSize, paragraph);
				} else if (block.type === blockquote) {
					// Only the selected blocks of the quote leave it.
					const first = tr.doc.resolve(Math.max(from, pos + 1));
					const last = tr.doc.resolve(Math.min(to, pos + block.nodeSize - 1));
					const inner = first.blockRange(last, (node) => node === block)!;
					tr.lift(inner, inner.depth - 1);
					again = true;
				}
			}
		}
		// Without the plugins of the state: nothing adds to the steps.
		const plain = EditorState.create({ doc: tr.doc, selection: tr.selection });
		let list: Transaction | undefined;
		const keep = (made: Transaction) => (list = made);
		if (!joinAsList(type)(plain, keep)) wrapInList(type)(plain, keep);
		if (!list || selectedList(plain.apply(list))?.type !== type) return false;
		for (const step of list.steps) tr.step(step);
		dispatch?.(tr.setSelection(state.selection.map(tr.doc, tr.mapping)).scrollIntoView());
		return true;
	};
}

/** Wraps the blocks of the selection. The wrappers of the type among them join the new one. */
function wrapAsOne(type: NodeType): Command {
	return (state, dispatch) => {
		const { $from, $to } = textRange(state);
		const range = $from.blockRange($to);
		let nested = false;
		for (let i = range?.startIndex ?? 0; i < (range?.endIndex ?? 0); i++) {
			if (range!.parent.child(i).type === type) nested = true;
		}
		if (!range || !nested || !range.parent.canReplaceWith(range.startIndex, range.endIndex, type)) {
			return wrapIn(type)(state, dispatch);
		}
		if (!dispatch) return true;
		const tr = state.tr;
		// From the last block: the positions of the blocks before it then stay.
		let pos = range.end;
		for (let i = range.endIndex - 1; i >= range.startIndex; i--) {
			const child = range.parent.child(i);
			pos -= child.nodeSize;
			if (child.type !== type) continue;
			const inner = tr.doc.resolve(pos + 1).blockRange(tr.doc.resolve(pos + child.nodeSize - 1))!;
			tr.lift(inner, inner.depth - 1);
		}
		const blocks = tr.doc
			.resolve(range.start)
			.blockRange(tr.doc.resolve(tr.mapping.map(range.end)))!;
		dispatch(tr.wrap(blocks, [{ type }]).scrollIntoView());
		return true;
	};
}

function toggleWrap(type: NodeType): Command {
	return (state, dispatch) => {
		const { $from, $to } = textRange(state);
		// The blocks of the wrapper itself, not of a list in it: the toggle takes the wrapper off.
		const range = $from.blockRange($to, (node) => node.type === type);
		if (!range) return wrapAsOne(type)(state, dispatch);
		const target = liftTarget(range);
		if (target == null) return false;
		if (dispatch) dispatch(state.tr.lift(range, target).scrollIntoView());
		return true;
	};
}

function toggleBlock(type: NodeType): Command {
	return (state, dispatch) => {
		const next = isBlockOn(state, type) ? state.schema.nodes.paragraph : type;
		return setBlockType(next)(state, dispatch);
	};
}

/** A change of blocks is its own undo step, also when it comes right after another one. */
function ownStep(command: Command): Command {
	return (state, dispatch, view) =>
		command(state, dispatch && ((tr) => dispatch(ownHistoryEvent(tr))), view);
}

/** Inserts a hard break (a line break in the same block). */
export const insertHardBreak: Command = (state, dispatch) => {
	const type = state.schema.nodes.hardBreak;
	if (!type) return false;
	const { $from } = state.selection;
	if (!$from.parent.type.contentMatch.matchType(type) && !$from.parent.inlineContent) return false;
	if ($from.parent.type.spec.code) return false;
	if (dispatch) dispatch(state.tr.replaceSelectionWith(type.create()).scrollIntoView());
	return true;
};

/** The range of the mark of `type` around `pos`, or `null` when the position is not in one. */
export function markRange(
	doc: ProseMirrorNode,
	pos: number,
	type: MarkType
): { from: number; to: number; mark: Mark } | null {
	const $pos = doc.resolve(pos);
	const { parent } = $pos;
	const start = $pos.start();
	// The child at the position, or the one before it when the position is at its end.
	let index = $pos.index();
	let mark = index < parent.childCount ? type.isInSet(parent.child(index).marks) : undefined;
	if (!mark && index > 0) {
		index -= 1;
		mark = type.isInSet(parent.child(index).marks);
	}
	if (!mark) return null;
	let from = start;
	for (let i = 0; i < index; i++) from += parent.child(i).nodeSize;
	let to = from + parent.child(index).nodeSize;
	let first = index;
	while (first > 0 && mark.isInSet(parent.child(first - 1).marks)) {
		first -= 1;
		from -= parent.child(first).nodeSize;
	}
	let last = index;
	while (last + 1 < parent.childCount && mark.isInSet(parent.child(last + 1).marks)) {
		last += 1;
		to += parent.child(last).nodeSize;
	}
	return { from, to, mark };
}

/** The link at the selection, for a link editor that the design layer builds. */
export type ComposerLinkState = {
	/** Whether the selection is in a link, or the whole selection is a link. */
	active: boolean;
	/** The URL of the link at the selection, or `null`. */
	href: string | null;
	/** The text of the link, or the selected text when there is no link. */
	text: string;
	/** The document range of the link, or of the selection when there is no link. */
	from: number;
	to: number;
	/**
	 * Whether a link can be set here (not in a code block or in code). A selection that spans
	 * blocks, such as the whole document, can take a link when it holds text.
	 */
	canSet: boolean;
};

/**
 * Calls `each` for the text in the range that can take the mark, with the range of each text
 * node. A range over several blocks (the whole document, a selected block) has text in many
 * text blocks. Inline leaves such as images and chips are not text, and code is literal text:
 * they do not get the mark.
 */
function eachMarkableText(
	doc: ProseMirrorNode,
	from: number,
	to: number,
	type: MarkType,
	each: (from: number, to: number) => void
) {
	doc.nodesBetween(from, to, (node, pos, parent) => {
		if (
			node.isText &&
			parent?.type.allowsMarkType(type) &&
			!node.marks.some((mark) => mark.type.spec.code)
		) {
			each(Math.max(pos, from), Math.min(pos + node.nodeSize, to));
		}
	});
}

export function getLinkState(state: EditorState): ComposerLinkState {
	const type = state.schema.marks.link;
	const { from, to, empty, $from } = state.selection;
	const selectedText = state.doc.textBetween(from, to, ' ');
	const code = state.schema.marks.code;
	let canSet = false;
	if (type && empty) {
		canSet =
			$from.parent.inlineContent &&
			$from.parent.type.allowsMarkType(type) &&
			!code?.isInSet(state.storedMarks || $from.marks());
	} else if (type) {
		eachMarkableText(state.doc, from, to, type, () => (canSet = true));
	}
	if (!type) return { active: false, href: null, text: selectedText, from, to, canSet: false };
	const range = markRange(state.doc, from, type);
	if (range && (empty || to <= range.to)) {
		return {
			active: true,
			href: range.mark.attrs.href,
			text: state.doc.textBetween(range.from, range.to, ' '),
			from: range.from,
			to: range.to,
			canSet
		};
	}
	return { active: false, href: null, text: selectedText, from, to, canSet };
}

export type SetLinkOptions = {
	/** The text to insert when the selection is empty and not in a link. Default: the URL. */
	text?: string;
	title?: string | null;
};

/**
 * Sets a link. On a selection it links the selected text. In a link with no selection, it
 * changes the URL of that link. Elsewhere it inserts `text` (or the URL) as a link. A host gets
 * `https://` and an email address gets `mailto:` (see `withLinkProtocol`). An unsafe URL (such
 * as `javascript:`) does nothing and returns `false`.
 */
export function setLink(href: string, options: SetLinkOptions = {}): Command {
	return (state, dispatch) => {
		const type = state.schema.marks.link;
		const safe = sanitizeLinkUrl(withLinkProtocol(href));
		if (!type || !safe) return false;
		const link = getLinkState(state);
		if (!link.canSet) return false;
		if (!dispatch) return true;
		const mark = type.create({ href: safe, title: options.title ?? null });
		const tr = state.tr;
		const { empty, from, to } = state.selection;
		if (!empty) {
			tr.removeMark(from, to, type);
			eachMarkableText(state.doc, from, to, type, (start, end) => tr.addMark(start, end, mark));
		} else if (link.active) {
			tr.removeMark(link.from, link.to, type).addMark(link.from, link.to, mark);
			if (options.text !== undefined && options.text !== link.text && options.text !== '') {
				tr.insertText(options.text, link.from, link.to);
				tr.addMark(link.from, link.from + options.text.length, mark);
			}
		} else {
			const text = options.text || linkText(href, safe);
			const marks = mark.addToSet(
				type.removeFromSet(state.storedMarks ?? state.selection.$from.marks())
			);
			tr.insert(from, state.schema.text(text, marks));
			tr.setSelection(TextSelection.create(tr.doc, from + text.length));
			tr.removeStoredMark(type);
		}
		dispatch(tr.scrollIntoView());
		return true;
	};
}

/**
 * A paste of one URL over selected text of a block links the text, less the spaces at its ends.
 * It does nothing for any other paste or selection, and over a selected URL: the new one then
 * replaces it.
 */
export function linkSelection(pasted: string): Command {
	return (state, dispatch) => {
		const url = pasted.trim();
		const { $from, $to, anchor, head, empty } = state.selection;
		let { from, to } = state.selection;
		if (empty || !$from.parent.inlineContent || !$from.sameParent($to) || !isPastedLink(url)) {
			return false;
		}
		// One character for each leaf, thus the offsets in this text are positions.
		const text = state.doc.textBetween(from, to, undefined, '\ufffc');
		from += text.length - text.trimStart().length;
		to -= text.length - text.trimEnd().length;
		const selected = state.doc.textBetween(from, to).trim();
		if (!selected || isUrl(selected)) return false;
		const words = state.apply(state.tr.setSelection(TextSelection.create(state.doc, from, to)));
		return setLink(url)(
			words,
			// The selection of the user stays.
			dispatch &&
				((tr) =>
					dispatch(ownHistoryEvent(tr.setSelection(TextSelection.create(tr.doc, anchor, head)))))
		);
	};
}

/** Removes the link at the selection, or the links in the selected range. */
export const removeLink: Command = (state, dispatch) => {
	const type = state.schema.marks.link;
	if (!type) return false;
	const { empty, from, to } = state.selection;
	if (empty) {
		const range = markRange(state.doc, from, type);
		if (!range) return false;
		if (dispatch) dispatch(state.tr.removeMark(range.from, range.to, type));
		return true;
	}
	if (!state.doc.rangeHasMark(from, to, type)) return false;
	if (dispatch) dispatch(state.tr.removeMark(from, to, type));
	return true;
};

export type InsertImageOptions = { src: string; alt?: string | null; title?: string | null };

/** Inserts an image at the selection. An unsafe `src` does nothing and returns `false`. */
export function insertImage(options: InsertImageOptions, at?: number): Command {
	return (state, dispatch) => {
		const type = state.schema.nodes.image;
		const src = sanitizeImageUrl(options.src);
		if (!type || !src) return false;
		const node = type.create({ src, alt: options.alt ?? null, title: options.title ?? null });
		const $pos = state.doc.resolve(at ?? state.selection.from);
		const index = $pos.index();
		if (!$pos.parent.canReplaceWith(index, index, type)) return false;
		if (dispatch) {
			const tr = at === undefined ? state.tr.replaceSelectionWith(node) : state.tr.insert(at, node);
			dispatch(tr.scrollIntoView());
		}
		return true;
	};
}

/** Builds the built-in commands for a schema. A command whose node or mark is missing is left out. */
export function createCommands(
	schema: EditorState['schema']
): Partial<Record<ComposerCommandName, ComposerCommand>> {
	const commands: Partial<Record<ComposerCommandName, ComposerCommand>> = {};
	for (const name of ['bold', 'italic', 'strike', 'code'] as const) {
		const type = schema.marks[name];
		if (!type) continue;
		const toggle = toggleMark(type);
		const code = name === 'code' ? undefined : schema.marks.code;
		commands[name] = {
			// Code excludes the other marks, thus they do not apply to code. A range with some
			// code and some other text, such as the whole document, takes the mark on that text.
			run: (state, dispatch, view) =>
				code && isAllCode(state, code) ? false : toggle(state, dispatch, view),
			isActive: (state) => isMarkActive(state, type)
		};
	}
	const { bulletList, orderedList, blockquote, codeBlock, paragraph, listItem } = schema.nodes;
	for (const [name, type] of [
		['bulletList', bulletList],
		['orderedList', orderedList]
	] as const) {
		if (!type || !listItem) continue;
		commands[name] = {
			run: ownStep(toggleList(type)),
			isActive: (state) => selectedList(state)?.type === type
		};
	}
	if (blockquote) {
		commands.blockquote = {
			run: ownStep(toggleWrap(blockquote)),
			isActive: (state) => ancestorDepth(state, [blockquote]) !== -1
		};
	}
	if (codeBlock) {
		commands.codeBlock = {
			run: ownStep(toggleBlock(codeBlock)),
			isActive: (state) => isBlockOn(state, codeBlock)
		};
	}
	commands.paragraph = {
		run: setBlockType(paragraph),
		isActive: (state) => isAllOfType(state, paragraph)
	};
	if (schema.nodes.hardBreak) commands.hardBreak = { run: insertHardBreak };
	commands.undo = { run: undo };
	commands.redo = { run: redo };
	if (schema.marks.link) {
		commands.unlink = { run: removeLink, isActive: (state) => getLinkState(state).active };
	}
	if (listItem) {
		commands.sinkListItem = { run: sinkListItem(listItem) };
		commands.liftListItem = { run: liftListItem(listItem) };
	}
	return commands;
}

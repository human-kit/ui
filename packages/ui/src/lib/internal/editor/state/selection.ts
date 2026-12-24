import { Slice, Fragment, type ResolvedPos, type Node } from '../model/index.js';
import { ReplaceStep, ReplaceAroundStep, type Mappable } from '../transform/index.js';
import type { Transaction } from './transaction.js';

/** `prosemirror-state` puts the same name on its classes: see `isTextSelection`. */
const kindName = (type: { prototype: Selection }, name: string) => {
	(type.prototype as unknown as { jsonID: string }).jsonID = name;
};

export abstract class Selection {
	constructor(
		readonly $anchor: ResolvedPos,
		readonly $head: ResolvedPos,
		ranges?: readonly SelectionRange[]
	) {
		this.ranges = ranges || [new SelectionRange($anchor.min($head), $anchor.max($head))];
	}

	ranges: readonly SelectionRange[];

	get anchor() {
		return this.$anchor.pos;
	}

	get head() {
		return this.$head.pos;
	}

	get from() {
		return this.$from.pos;
	}

	get to() {
		return this.$to.pos;
	}

	get $from() {
		return this.ranges[0].$from;
	}

	get $to() {
		return this.ranges[0].$to;
	}

	get empty(): boolean {
		const ranges = this.ranges;
		for (let i = 0; i < ranges.length; i++)
			if (ranges[i].$from.pos != ranges[i].$to.pos) return false;
		return true;
	}

	abstract eq(selection: Selection): boolean;

	abstract map(doc: Node, mapping: Mappable): Selection;

	content() {
		return this.$from.doc.slice(this.from, this.to, true);
	}

	replace(tr: Transaction, content = Slice.empty) {
		// Put the new selection at the position after the inserted
		// content. When that ended in an inline node, search backwards,
		// to get the position after that node. If not, search forward.
		let lastNode = content.content.lastChild;
		let lastParent = null;
		for (let i = 0; i < content.openEnd; i++) {
			lastParent = lastNode!;
			lastNode = lastNode!.lastChild;
		}

		const mapFrom = tr.steps.length;
		const ranges = this.ranges;
		for (let i = 0; i < ranges.length; i++) {
			const { $from, $to } = ranges[i];
			const mapping = tr.mapping.slice(mapFrom);
			tr.replaceRange(mapping.map($from.pos), mapping.map($to.pos), i ? Slice.empty : content);
			if (i == 0)
				selectionToInsertionEnd(
					tr,
					mapFrom,
					(lastNode ? lastNode.isInline : lastParent && lastParent.isTextblock) ? -1 : 1
				);
		}
	}

	replaceWith(tr: Transaction, node: Node) {
		const mapFrom = tr.steps.length;
		const ranges = this.ranges;
		for (let i = 0; i < ranges.length; i++) {
			const { $from, $to } = ranges[i];
			const mapping = tr.mapping.slice(mapFrom);
			const from = mapping.map($from.pos);
			const to = mapping.map($to.pos);
			if (i) {
				tr.deleteRange(from, to);
			} else {
				tr.replaceRangeWith(from, to, node);
				selectionToInsertionEnd(tr, mapFrom, node.isInline ? -1 : 1);
			}
		}
	}

	abstract toJSON(): any;

	static findFrom($pos: ResolvedPos, dir: number, textOnly: boolean = false): Selection | null {
		const inner = $pos.parent.inlineContent
			? new TextSelection($pos)
			: findSelectionIn($pos.node(0), $pos.parent, $pos.pos, $pos.index(), dir, textOnly);
		if (inner) return inner;

		for (let depth = $pos.depth - 1; depth >= 0; depth--) {
			const found =
				dir < 0
					? findSelectionIn(
							$pos.node(0),
							$pos.node(depth),
							$pos.before(depth + 1),
							$pos.index(depth),
							dir,
							textOnly
						)
					: findSelectionIn(
							$pos.node(0),
							$pos.node(depth),
							$pos.after(depth + 1),
							$pos.index(depth) + 1,
							dir,
							textOnly
						);
			if (found) return found;
		}
		return null;
	}

	static near($pos: ResolvedPos, bias = 1): Selection {
		return (
			this.findFrom($pos, bias) || this.findFrom($pos, -bias) || new AllSelection($pos.node(0))
		);
	}

	static atStart(doc: Node): Selection {
		return findSelectionIn(doc, doc, 0, 0, 1) || new AllSelection(doc);
	}

	static atEnd(doc: Node): Selection {
		return findSelectionIn(doc, doc, doc.content.size, doc.childCount, -1) || new AllSelection(doc);
	}

	getBookmark(): SelectionBookmark {
		return TextSelection.between(this.$anchor, this.$head).getBookmark();
	}

	declare visible: boolean;
}

Selection.prototype.visible = true;

export interface SelectionBookmark {
	map: (mapping: Mappable) => SelectionBookmark;

	resolve: (doc: Node) => Selection;
}

export class SelectionRange {
	constructor(
		readonly $from: ResolvedPos,
		readonly $to: ResolvedPos
	) {}
}

let warnedAboutTextSelection = false;
function checkTextSelection($pos: ResolvedPos) {
	if (!warnedAboutTextSelection && !$pos.parent.inlineContent) {
		warnedAboutTextSelection = true;
		console['warn'](
			'TextSelection endpoint not pointing into a node with inline content (' +
				$pos.parent.type.name +
				')'
		);
	}
}

export class TextSelection extends Selection {
	constructor($anchor: ResolvedPos, $head = $anchor) {
		checkTextSelection($anchor);
		checkTextSelection($head);
		super($anchor, $head);
	}

	get $cursor() {
		return this.$anchor.pos == this.$head.pos ? this.$head : null;
	}

	map(doc: Node, mapping: Mappable): Selection {
		const $head = doc.resolve(mapping.map(this.head));
		if (!$head.parent.inlineContent) return Selection.near($head);
		const $anchor = doc.resolve(mapping.map(this.anchor));
		return new TextSelection($anchor.parent.inlineContent ? $anchor : $head, $head);
	}

	replace(tr: Transaction, content = Slice.empty) {
		super.replace(tr, content);
		if (content == Slice.empty) {
			const marks = this.$from.marksAcross(this.$to);
			if (marks) tr.ensureMarks(marks);
		}
	}

	eq(other: Selection): boolean {
		return isTextSelection(other) && other.anchor == this.anchor && other.head == this.head;
	}

	getBookmark() {
		return new TextBookmark(this.anchor, this.head);
	}

	toJSON(): any {
		return { type: 'text', anchor: this.anchor, head: this.head };
	}

	static create(doc: Node, anchor: number, head = anchor) {
		const $anchor = doc.resolve(anchor);
		return new this($anchor, head == anchor ? $anchor : doc.resolve(head));
	}

	static between($anchor: ResolvedPos, $head: ResolvedPos, bias?: number): Selection {
		const dPos = $anchor.pos - $head.pos;
		if (!bias || dPos) bias = dPos >= 0 ? 1 : -1;
		if (!$head.parent.inlineContent) {
			const found = Selection.findFrom($head, bias, true) || Selection.findFrom($head, -bias, true);
			if (found) $head = found.$head;
			else return Selection.near($head, bias);
		}
		if (!$anchor.parent.inlineContent) {
			if (dPos == 0) {
				$anchor = $head;
			} else {
				$anchor = (Selection.findFrom($anchor, -bias, true) ||
					Selection.findFrom($anchor, bias, true))!.$anchor;
				if ($anchor.pos < $head.pos != dPos < 0) $anchor = $head;
			}
		}
		return new TextSelection($anchor, $head);
	}
}

kindName(TextSelection, 'text');

class TextBookmark {
	constructor(
		readonly anchor: number,
		readonly head: number
	) {}

	map(mapping: Mappable) {
		return new TextBookmark(mapping.map(this.anchor), mapping.map(this.head));
	}
	resolve(doc: Node) {
		return TextSelection.between(doc.resolve(this.anchor), doc.resolve(this.head));
	}
}

export class NodeSelection extends Selection {
	constructor($pos: ResolvedPos) {
		const node = $pos.nodeAfter!;
		const $end = $pos.node(0).resolve($pos.pos + node.nodeSize);
		super($pos, $end);
		this.node = node;
	}

	node: Node;

	map(doc: Node, mapping: Mappable): Selection {
		const { deleted, pos } = mapping.mapResult(this.anchor);
		const $pos = doc.resolve(pos);
		if (deleted) return Selection.near($pos);
		return new NodeSelection($pos);
	}

	content() {
		return new Slice(Fragment.from(this.node), 0, 0);
	}

	eq(other: Selection): boolean {
		return isNodeSelection(other) && other.anchor == this.anchor;
	}

	toJSON(): any {
		return { type: 'node', anchor: this.anchor };
	}

	getBookmark() {
		return new NodeBookmark(this.anchor);
	}

	static create(doc: Node, from: number) {
		return new NodeSelection(doc.resolve(from));
	}

	static isSelectable(node: Node) {
		return !node.isText && node.type.spec.selectable !== false;
	}
}

NodeSelection.prototype.visible = false;

kindName(NodeSelection, 'node');

class NodeBookmark {
	constructor(readonly anchor: number) {}
	map(mapping: Mappable) {
		const { deleted, pos } = mapping.mapResult(this.anchor);
		return deleted ? new TextBookmark(pos, pos) : new NodeBookmark(pos);
	}
	resolve(doc: Node) {
		const $pos = doc.resolve(this.anchor);
		const node = $pos.nodeAfter;
		if (node && NodeSelection.isSelectable(node)) return new NodeSelection($pos);
		return Selection.near($pos);
	}
}

export class AllSelection extends Selection {
	constructor(doc: Node) {
		super(doc.resolve(0), doc.resolve(doc.content.size));
	}

	replace(tr: Transaction, content = Slice.empty) {
		if (content == Slice.empty) {
			tr.delete(0, tr.doc.content.size);
			const sel = Selection.atStart(tr.doc);
			if (!sel.eq(tr.selection)) tr.setSelection(sel);
		} else {
			super.replace(tr, content);
		}
	}

	toJSON(): any {
		return { type: 'all' };
	}

	map(doc: Node) {
		return new AllSelection(doc);
	}

	eq(other: Selection) {
		return isAllSelection(other);
	}

	getBookmark() {
		return AllBookmark;
	}
}

kindName(AllSelection, 'all');

const AllBookmark = {
	map() {
		return this;
	},
	resolve(doc: Node) {
		return new AllSelection(doc);
	}
};

// FIXME we'll need some awareness of text direction when scanning for selections

// Try to find a selection inside the given node. `pos` points at the
// position where the search starts. When `text` is true, only return
// text selections.
function findSelectionIn(
	doc: Node,
	node: Node,
	pos: number,
	index: number,
	dir: number,
	text = false
): Selection | null {
	if (node.inlineContent) return TextSelection.create(doc, pos);
	for (let i = index - (dir > 0 ? 0 : 1); dir > 0 ? i < node.childCount : i >= 0; i += dir) {
		const child = node.child(i);
		if (!child.isAtom) {
			const inner = findSelectionIn(
				doc,
				child,
				pos + dir,
				dir < 0 ? child.childCount : 0,
				dir,
				text
			);
			if (inner) return inner;
		} else if (!text && NodeSelection.isSelectable(child)) {
			return NodeSelection.create(doc, pos - (dir < 0 ? child.nodeSize : 0));
		}
		pos += child.nodeSize * dir;
	}
	return null;
}

function selectionToInsertionEnd(tr: Transaction, startLen: number, bias: number) {
	const last = tr.steps.length - 1;
	if (last < startLen) return;
	const step = tr.steps[last];
	if (!(step instanceof ReplaceStep || step instanceof ReplaceAroundStep)) return;
	const map = tr.mapping.maps[last];
	let end: number | undefined;
	map.forEach((_from, _to, _newFrom, newTo) => {
		if (end == null) end = newTo;
	});
	tr.setSelection(Selection.near(tr.doc.resolve(end!), bias));
}

/**
 * The kind of a selection. A selection can come from another copy of the classes (an application
 * that has its own), thus these read the name of the kind and not the class.
 */
const kindOf = (selection: Selection) => (selection as unknown as { jsonID: string }).jsonID;
export function isTextSelection(selection: Selection): selection is TextSelection {
	return kindOf(selection) === 'text';
}

export function isNodeSelection(selection: Selection): selection is NodeSelection {
	return kindOf(selection) === 'node';
}

export function isAllSelection(selection: Selection): selection is AllSelection {
	return kindOf(selection) === 'all';
}

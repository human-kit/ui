import { Fragment } from './fragment.js';
import { Mark } from './mark.js';
import type { Schema, NodeType, Attrs, MarkType, Attribute } from './schema.js';
import { Slice, replace } from './replace.js';
import { ResolvedPos } from './resolved-pos.js';
import { compareDeep } from './compare-deep.js';

const emptyAttrs: Attrs = Object.create(null);

export class Node {
	constructor(
		readonly type: NodeType,
		readonly attrs: Attrs,
		// A fragment holding the node's children.
		content?: Fragment | null,
		readonly marks = Mark.none
	) {
		this.content = content || Fragment.empty;
		this.nodeSize = type.isLeaf ? 1 : 2 + this.content.size;
	}

	readonly content: Fragment;

	get children() {
		return this.content.content;
	}

	readonly text: string | undefined;

	/** A field and not a getter: each search of a position adds up the sizes of the nodes. */
	readonly nodeSize: number;

	get childCount() {
		return this.content.childCount;
	}

	child(index: number) {
		return this.content.child(index);
	}

	maybeChild(index: number) {
		return this.content.maybeChild(index);
	}

	forEach(f: (node: Node, offset: number, index: number) => void) {
		this.content.forEach(f);
	}

	nodesBetween(
		from: number,
		to: number,
		f: (node: Node, pos: number, parent: Node | null, index: number) => void | boolean,
		startPos = 0
	) {
		this.content.nodesBetween(from, to, f, startPos, this);
	}

	descendants(f: (node: Node, pos: number, parent: Node | null, index: number) => void | boolean) {
		this.nodesBetween(0, this.content.size, f);
	}

	get textContent() {
		return this.isLeaf && this.type.spec.leafText
			? this.type.spec.leafText(this)
			: this.textBetween(0, this.content.size, '');
	}

	textBetween(
		from: number,
		to: number,
		blockSeparator?: string | null,
		leafText?: null | string | ((leafNode: Node) => string)
	) {
		return this.content.textBetween(from, to, blockSeparator, leafText);
	}

	get firstChild(): Node | null {
		return this.content.firstChild;
	}

	get lastChild(): Node | null {
		return this.content.lastChild;
	}

	eq(other: Node) {
		return this == other || (this.sameMarkup(other) && this.content.eq(other.content));
	}

	sameMarkup(other: Node) {
		return this.hasMarkup(other.type, other.attrs, other.marks);
	}

	hasMarkup(type: NodeType, attrs?: Attrs | null, marks?: readonly Mark[]): boolean {
		return (
			this.type == type &&
			compareDeep(this.attrs, attrs || type.defaultAttrs || emptyAttrs) &&
			Mark.sameSet(this.marks, marks || Mark.none)
		);
	}

	copy(content: Fragment | null = null): Node {
		if (content == this.content) return this;
		return new Node(this.type, this.attrs, content, this.marks);
	}

	mark(marks: readonly Mark[]): Node {
		return marks == this.marks ? this : new Node(this.type, this.attrs, this.content, marks);
	}

	cut(from: number, to: number = this.content.size): Node {
		if (from == 0 && to == this.content.size) return this;
		return this.copy(this.content.cut(from, to));
	}

	slice(from: number, to: number = this.content.size, includeParents = false) {
		if (from == to) return Slice.empty;

		const $from = this.resolve(from);
		const $to = this.resolve(to);
		const depth = includeParents ? 0 : $from.sharedDepth(to);
		const start = $from.start(depth);
		const node = $from.node(depth);
		const content = node.content.cut($from.pos - start, $to.pos - start);
		return new Slice(content, $from.depth - depth, $to.depth - depth);
	}

	replace(from: number, to: number, slice: Slice) {
		return replace(this.resolve(from), this.resolve(to), slice);
	}

	nodeAt(pos: number): Node | null {
		for (let node: Node | null = this; ;) {
			const { index, offset } = node.content.findIndex(pos);
			node = node.maybeChild(index);
			if (!node) return null;
			if (offset == pos || node.isText) return node;
			pos -= offset + 1;
		}
	}

	childAfter(pos: number): { node: Node | null; index: number; offset: number } {
		const { index, offset } = this.content.findIndex(pos);
		return { node: this.content.maybeChild(index), index, offset };
	}

	childBefore(pos: number): { node: Node | null; index: number; offset: number } {
		if (pos == 0) return { node: null, index: 0, offset: 0 };
		const { index, offset } = this.content.findIndex(pos);
		if (offset < pos) return { node: this.content.child(index), index, offset };
		const node = this.content.child(index - 1);
		return { node, index: index - 1, offset: offset - node.nodeSize };
	}

	resolve(pos: number) {
		return ResolvedPos.resolveCached(this, pos);
	}

	/** @internal */ resolveNoCache(pos: number) {
		return ResolvedPos.resolve(this, pos);
	}

	rangeHasMark(from: number, to: number, type: Mark | MarkType): boolean {
		let found = false;
		if (to > from)
			this.nodesBetween(from, to, (node) => {
				if (type.isInSet(node.marks)) found = true;
				return !found;
			});
		return found;
	}

	get isBlock() {
		return this.type.isBlock;
	}

	get isTextblock() {
		return this.type.isTextblock;
	}

	get inlineContent() {
		return this.type.inlineContent;
	}

	get isInline() {
		return this.type.isInline;
	}

	get isText() {
		return this.type.isText;
	}

	get isLeaf() {
		return this.type.isLeaf;
	}

	get isAtom() {
		return this.type.isAtom;
	}

	toString(): string {
		if (this.type.spec.toDebugString) return this.type.spec.toDebugString(this);
		let name = this.type.name;
		if (this.content.size) name += '(' + this.content.toStringInner() + ')';
		return wrapMarks(this.marks, name);
	}

	contentMatchAt(index: number) {
		const match = this.type.contentMatch.matchFragment(this.content, 0, index);
		if (!match) throw new Error('Called contentMatchAt on a node with invalid content');
		return match;
	}

	canReplace(
		from: number,
		to: number,
		replacement = Fragment.empty,
		start = 0,
		end = replacement.childCount
	) {
		const one = this.contentMatchAt(from).matchFragment(replacement, start, end);
		const two = one && one.matchFragment(this.content, to);
		if (!two || !two.validEnd) return false;
		for (let i = start; i < end; i++)
			if (!this.type.allowsMarks(replacement.child(i).marks)) return false;
		return true;
	}

	canReplaceWith(from: number, to: number, type: NodeType, marks?: readonly Mark[]) {
		if (marks && !this.type.allowsMarks(marks)) return false;
		const start = this.contentMatchAt(from).matchType(type);
		const end = start && start.matchFragment(this.content, to);
		return end ? end.validEnd : false;
	}

	canAppend(other: Node) {
		if (other.content.size) return this.canReplace(this.childCount, this.childCount, other.content);
		else return this.type.compatibleContent(other.type);
	}

	check() {
		this.type.checkContent(this.content);
		checkAttrs(this.type.attrs, this.attrs, 'node', this.type.name);
		let copy = Mark.none;
		for (let i = 0; i < this.marks.length; i++) {
			const mark = this.marks[i];
			checkAttrs(mark.type.attrs, mark.attrs, 'mark', mark.type.name);
			copy = mark.addToSet(copy);
		}
		if (!Mark.sameSet(copy, this.marks))
			throw new RangeError(
				`Invalid collection of marks for node ${this.type.name}: ${this.marks.map((m) => m.type.name)}`
			);
		this.content.forEach((node) => node.check());
	}

	/** The composer calls it after each change, thus it adds only the fields that it needs. */
	toJSON(): any {
		const { type, content, marks } = this;
		const json: any = type.hasAttrs ? { type: type.name, attrs: this.attrs } : { type: type.name };
		if (content.size) json.content = content.toJSON();
		if (marks.length) json.marks = marks.map((mark) => mark.toJSON());
		return json;
	}

	static fromJSON(schema: Schema, json: any): Node {
		if (!json) throw new RangeError('Invalid input for Node.fromJSON');
		let marks: Mark[] | undefined = undefined;
		if (json.marks) {
			if (!Array.isArray(json.marks)) throw new RangeError('Invalid mark data for Node.fromJSON');
			marks = json.marks.map(schema.markFromJSON);
		}
		if (json.type == 'text') {
			if (typeof json.text != 'string') throw new RangeError('Invalid text node in JSON');
			return schema.text(json.text, marks);
		}
		const content = Fragment.fromJSON(schema, json.content);
		const node = schema.nodeType(json.type).create(json.attrs, content, marks);
		return node;
	}
}

(Node.prototype as any).text = undefined;

// V8 can leak big strings if you take a slice from them and hang on
// to the slice (https://issues.chromium.org/issues/41480525). If it
// looks like we're on V8 (by stack trace pattern), use such strings
// as index to an object first to intern them to avoid leaking memory
// in, for example, inverted steps stored in history. (#1609)
const v8InternHack = ((): ((s: string) => string) => {
	const { stack } = new Error('/');
	if (!stack || !/\n\s*at\s/.test(stack)) return (s) => s;
	const obj = Object.create(null);
	return (s) => {
		void obj[s];
		return s;
	};
})();

export class TextNode extends Node {
	readonly text: string;

	constructor(type: NodeType, attrs: Attrs, content: string, marks?: readonly Mark[]) {
		super(type, attrs, null, marks);
		if (!content) throw new RangeError('Empty text nodes are not allowed');
		this.text = content;
		(this as { nodeSize: number }).nodeSize = content.length;
	}

	toString() {
		if (this.type.spec.toDebugString) return this.type.spec.toDebugString(this);
		return wrapMarks(this.marks, JSON.stringify(this.text));
	}

	get textContent() {
		return this.text;
	}

	textBetween(from: number, to: number) {
		return v8InternHack(this.text.slice(from, to));
	}

	mark(marks: readonly Mark[]) {
		return marks == this.marks ? this : new TextNode(this.type, this.attrs, this.text, marks);
	}

	withText(text: string) {
		if (text == this.text) return this;
		return new TextNode(this.type, this.attrs, text, this.marks);
	}

	cut(from = 0, to = this.text.length) {
		if (from == 0 && to == this.text.length) return this;
		return this.withText(v8InternHack(this.text.slice(from, to)));
	}

	eq(other: Node) {
		return this == other || (this.sameMarkup(other) && this.text == other.text);
	}

	toJSON() {
		const { text, marks } = this;
		return marks.length
			? { type: 'text', marks: marks.map((mark) => mark.toJSON()), text }
			: { type: 'text', text };
	}
}

function wrapMarks(marks: readonly Mark[], str: string) {
	for (let i = marks.length - 1; i >= 0; i--) str = marks[i].type.name + '(' + str + ')';
	return str;
}

function checkAttrs(
	attrs: { [name: string]: Attribute },
	values: Attrs,
	type: string,
	name: string
) {
	for (const attr in values)
		if (!(attr in attrs))
			throw new RangeError(`Unsupported attribute ${attr} for ${type} of type ${name}`);
	for (const attr in attrs) {
		if (attrs[attr].validate) attrs[attr].validate(values[attr]);
	}
}

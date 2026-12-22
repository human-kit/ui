import { findDiffStart, findDiffEnd } from './diff.js';
import type { Node, TextNode } from './node.js';
import type { Schema } from './schema.js';

export class Fragment {
	readonly size: number;

	constructor(
		readonly content: readonly Node[],
		size?: number
	) {
		this.size = size || 0;
		if (size == null) for (let i = 0; i < content.length; i++) this.size += content[i].nodeSize;
	}

	nodesBetween(
		from: number,
		to: number,
		f: (node: Node, start: number, parent: Node | null, index: number) => boolean | void,
		nodeStart = 0,
		parent?: Node
	) {
		for (let i = 0, pos = 0; pos < to; i++) {
			const child = this.content[i];
			const end = pos + child.nodeSize;
			if (
				end > from &&
				f(child, nodeStart + pos, parent || null, i) !== false &&
				child.content.size
			) {
				const start = pos + 1;
				child.nodesBetween(
					Math.max(0, from - start),
					Math.min(child.content.size, to - start),
					f,
					nodeStart + start
				);
			}
			pos = end;
		}
	}

	descendants(f: (node: Node, pos: number, parent: Node | null, index: number) => boolean | void) {
		this.nodesBetween(0, this.size, f);
	}

	textBetween(
		from: number,
		to: number,
		blockSeparator?: string | null,
		leafText?: string | null | ((leafNode: Node) => string)
	) {
		let text = '';
		let first = true;
		this.nodesBetween(
			from,
			to,
			(node, pos) => {
				const nodeText = node.isText
					? node.text!.slice(Math.max(from, pos) - pos, to - pos)
					: !node.isLeaf
						? ''
						: leafText
							? typeof leafText === 'function'
								? leafText(node)
								: leafText
							: node.type.spec.leafText
								? node.type.spec.leafText(node)
								: '';
				if (node.isBlock && ((node.isLeaf && nodeText) || node.isTextblock) && blockSeparator) {
					if (first) first = false;
					else text += blockSeparator;
				}
				text += nodeText;
			},
			0
		);
		return text;
	}

	append(other: Fragment) {
		if (!other.size) return this;
		if (!this.size) return other;
		const last = this.lastChild!;
		const first = other.firstChild!;
		const content = this.content.slice();
		let i = 0;
		if (last.isText && last.sameMarkup(first)) {
			content[content.length - 1] = (last as TextNode).withText(last.text! + first.text!);
			i = 1;
		}
		for (; i < other.content.length; i++) content.push(other.content[i]);
		return new Fragment(content, this.size + other.size);
	}

	cut(from: number, to = this.size) {
		if (from == 0 && to == this.size) return this;
		const result: Node[] = [];
		let size = 0;
		if (to > from)
			for (let i = 0, pos = 0; pos < to; i++) {
				let child = this.content[i];
				const end = pos + child.nodeSize;
				if (end > from) {
					if (pos < from || end > to) {
						if (child.isText)
							child = child.cut(Math.max(0, from - pos), Math.min(child.text!.length, to - pos));
						else
							child = child.cut(
								Math.max(0, from - pos - 1),
								Math.min(child.content.size, to - pos - 1)
							);
					}
					result.push(child);
					size += child.nodeSize;
				}
				pos = end;
			}
		return new Fragment(result, size);
	}

	/** @internal */ cutByIndex(from: number, to: number) {
		if (from == to) return Fragment.empty;
		if (from == 0 && to == this.content.length) return this;
		return new Fragment(this.content.slice(from, to));
	}

	replaceChild(index: number, node: Node) {
		const current = this.content[index];
		if (current == node) return this;
		const copy = this.content.slice();
		const size = this.size + node.nodeSize - current.nodeSize;
		copy[index] = node;
		return new Fragment(copy, size);
	}

	addToStart(node: Node) {
		return new Fragment([node].concat(this.content), this.size + node.nodeSize);
	}

	addToEnd(node: Node) {
		return new Fragment(this.content.concat(node), this.size + node.nodeSize);
	}

	eq(other: Fragment): boolean {
		if (this == other) return true;
		if (this.content.length != other.content.length) return false;
		for (let i = 0; i < this.content.length; i++)
			if (!this.content[i].eq(other.content[i])) return false;
		return true;
	}

	get firstChild(): Node | null {
		return this.content.length ? this.content[0] : null;
	}

	get lastChild(): Node | null {
		return this.content.length ? this.content[this.content.length - 1] : null;
	}

	get childCount() {
		return this.content.length;
	}

	child(index: number) {
		const found = this.content[index];
		if (!found) throw new RangeError('Index ' + index + ' out of range for ' + this);
		return found;
	}

	maybeChild(index: number): Node | null {
		return this.content[index] || null;
	}

	forEach(f: (node: Node, offset: number, index: number) => void) {
		for (let i = 0, p = 0; i < this.content.length; i++) {
			const child = this.content[i];
			f(child, p, i);
			p += child.nodeSize;
		}
	}

	findDiffStart(other: Fragment, pos = 0) {
		return findDiffStart(this, other, pos);
	}

	findDiffEnd(other: Fragment, pos = this.size, otherPos = other.size) {
		return findDiffEnd(this, other, pos, otherPos);
	}

	/** @internal */ findIndex(pos: number): { index: number; offset: number } {
		if (pos == 0) return retIndex(0, pos);
		if (pos == this.size) return retIndex(this.content.length, pos);
		if (pos > this.size || pos < 0)
			throw new RangeError(`Position ${pos} outside of fragment (${this})`);
		for (let i = 0, curPos = 0; ; i++) {
			const cur = this.child(i);
			const end = curPos + cur.nodeSize;
			if (end >= pos) {
				if (end == pos) return retIndex(i + 1, end);
				return retIndex(i, curPos);
			}
			curPos = end;
		}
	}

	toString(): string {
		return '<' + this.toStringInner() + '>';
	}

	/** @internal */ toStringInner() {
		return this.content.join(', ');
	}

	toJSON(): any {
		const { content } = this;
		if (!content.length) return null;
		const json = new Array(content.length);
		for (let i = 0; i < content.length; i++) json[i] = content[i].toJSON();
		return json;
	}

	static fromJSON(schema: Schema, value: any) {
		if (!value) return Fragment.empty;
		if (!Array.isArray(value)) throw new RangeError('Invalid input for Fragment.fromJSON');
		return Fragment.fromArray(value.map(schema.nodeFromJSON));
	}

	static fromArray(array: readonly Node[]) {
		if (!array.length) return Fragment.empty;
		let joined: Node[] | undefined;
		let size = 0;
		for (let i = 0; i < array.length; i++) {
			const node = array[i];
			size += node.nodeSize;
			if (i && node.isText && array[i - 1].sameMarkup(node)) {
				if (!joined) joined = array.slice(0, i);
				joined[joined.length - 1] = (node as TextNode).withText(
					(joined[joined.length - 1] as TextNode).text + (node as TextNode).text
				);
			} else if (joined) {
				joined.push(node);
			}
		}
		return new Fragment(joined || array, size);
	}

	static from(nodes?: Fragment | Node | readonly Node[] | null) {
		if (!nodes) return Fragment.empty;
		// Not `instanceof`: a schema from another copy of the classes makes its own fragments.
		if ((nodes as Fragment).nodesBetween && !(nodes as unknown as Node).type) {
			return nodes as Fragment;
		}
		if (Array.isArray(nodes)) return this.fromArray(nodes);
		if ((nodes as Node).attrs) return new Fragment([nodes as Node], (nodes as Node).nodeSize);
		throw new RangeError(`Can not convert ${nodes} to a Fragment`);
	}

	static empty: Fragment = new Fragment([], 0);
}

const found = { index: 0, offset: 0 };
function retIndex(index: number, offset: number) {
	found.index = index;
	found.offset = offset;
	return found;
}

import { Mark } from './mark.js';
import type { Node } from './node.js';

export class ResolvedPos {
	depth: number;

	constructor(
		readonly pos: number,
		/** @internal */ readonly path: any[],
		readonly parentOffset: number
	) {
		this.depth = path.length / 3 - 1;
	}

	/** @internal */ resolveDepth(val: number | undefined | null) {
		if (val == null) return this.depth;
		if (val < 0) return this.depth + val;
		return val;
	}

	get parent() {
		return this.node(this.depth);
	}

	get doc() {
		return this.node(0);
	}

	node(depth?: number | null): Node {
		return this.path[this.resolveDepth(depth) * 3];
	}

	index(depth?: number | null): number {
		return this.path[this.resolveDepth(depth) * 3 + 1];
	}

	indexAfter(depth?: number | null): number {
		depth = this.resolveDepth(depth);
		return this.index(depth) + (depth == this.depth && !this.textOffset ? 0 : 1);
	}

	start(depth?: number | null): number {
		depth = this.resolveDepth(depth);
		return depth == 0 ? 0 : this.path[depth * 3 - 1] + 1;
	}

	end(depth?: number | null): number {
		depth = this.resolveDepth(depth);
		return this.start(depth) + this.node(depth).content.size;
	}

	before(depth?: number | null): number {
		depth = this.resolveDepth(depth);
		if (!depth) throw new RangeError('There is no position before the top-level node');
		return depth == this.depth + 1 ? this.pos : this.path[depth * 3 - 1];
	}

	after(depth?: number | null): number {
		depth = this.resolveDepth(depth);
		if (!depth) throw new RangeError('There is no position after the top-level node');
		return depth == this.depth + 1
			? this.pos
			: this.path[depth * 3 - 1] + this.path[depth * 3].nodeSize;
	}

	get textOffset(): number {
		return this.pos - this.path[this.path.length - 1];
	}

	get nodeAfter(): Node | null {
		const parent = this.parent;
		const index = this.index(this.depth);
		if (index == parent.childCount) return null;
		const dOff = this.pos - this.path[this.path.length - 1];
		const child = parent.child(index);
		return dOff ? parent.child(index).cut(dOff) : child;
	}

	get nodeBefore(): Node | null {
		const index = this.index(this.depth);
		const dOff = this.pos - this.path[this.path.length - 1];
		if (dOff) return this.parent.child(index).cut(0, dOff);
		return index == 0 ? null : this.parent.child(index - 1);
	}

	posAtIndex(index: number, depth?: number | null): number {
		depth = this.resolveDepth(depth);
		const node = this.path[depth * 3];
		let pos = depth == 0 ? 0 : this.path[depth * 3 - 1] + 1;
		for (let i = 0; i < index; i++) pos += node.child(i).nodeSize;
		return pos;
	}

	marks(): readonly Mark[] {
		const parent = this.parent;
		const index = this.index();

		// In an empty parent, return the empty array
		if (parent.content.size == 0) return Mark.none;

		// When inside a text node, just return the text node's marks
		if (this.textOffset) return parent.child(index).marks;

		let main = parent.maybeChild(index - 1);
		let other = parent.maybeChild(index);
		// If the `after` flag is true of there is no node before, make
		// the node after this position the main reference.
		if (!main) {
			const tmp = main;
			main = other;
			other = tmp;
		}

		// Use all marks in the main node, except those that have
		// `inclusive` set to false and are not present in the other node.
		let marks = main!.marks;
		for (let i = 0; i < marks.length; i++)
			if (marks[i].type.spec.inclusive === false && (!other || !marks[i].isInSet(other.marks)))
				marks = marks[i--].removeFromSet(marks);

		return marks;
	}

	marksAcross($end: ResolvedPos): readonly Mark[] | null {
		const after = this.parent.maybeChild(this.index());
		if (!after || !after.isInline) return null;

		let marks = after.marks;
		const next = $end.parent.maybeChild($end.index());
		for (let i = 0; i < marks.length; i++)
			if (marks[i].type.spec.inclusive === false && (!next || !marks[i].isInSet(next.marks)))
				marks = marks[i--].removeFromSet(marks);
		return marks;
	}

	sharedDepth(pos: number): number {
		for (let depth = this.depth; depth > 0; depth--)
			if (this.start(depth) <= pos && this.end(depth) >= pos) return depth;
		return 0;
	}

	blockRange(other: ResolvedPos = this, pred?: (node: Node) => boolean): NodeRange | null {
		if (other.pos < this.pos) return other.blockRange(this);
		for (
			let d = this.depth - (this.parent.inlineContent || this.pos == other.pos ? 1 : 0);
			d >= 0;
			d--
		)
			if (other.pos <= this.end(d) && (!pred || pred(this.node(d))))
				return new NodeRange(this, other, d);
		return null;
	}

	sameParent(other: ResolvedPos): boolean {
		return this.pos - this.parentOffset == other.pos - other.parentOffset;
	}

	max(other: ResolvedPos): ResolvedPos {
		return other.pos > this.pos ? other : this;
	}

	min(other: ResolvedPos): ResolvedPos {
		return other.pos < this.pos ? other : this;
	}

	static resolve(doc: Node, pos: number): ResolvedPos {
		if (!(pos >= 0 && pos <= doc.content.size))
			throw new RangeError('Position ' + pos + ' out of range');
		const path: Array<Node | number> = [];
		let start = 0;
		let parentOffset = pos;
		for (let node = doc; ;) {
			const { index, offset } = node.content.findIndex(parentOffset);
			const rem = parentOffset - offset;
			path.push(node, index, start + offset);
			if (!rem) break;
			node = node.child(index);
			if (node.isText) break;
			parentOffset = rem - 1;
			start += offset + 1;
		}
		return new ResolvedPos(pos, path, parentOffset);
	}

	static resolveCached(doc: Node, pos: number): ResolvedPos {
		let cache = resolveCache.get(doc);
		if (cache) {
			for (let i = 0; i < cache.elts.length; i++) {
				const elt = cache.elts[i];
				if (elt.pos == pos) return elt;
			}
		} else {
			resolveCache.set(doc, (cache = new ResolveCache()));
		}
		const result = (cache.elts[cache.i] = ResolvedPos.resolve(doc, pos));
		cache.i = (cache.i + 1) % resolveCacheSize;
		return result;
	}
}

class ResolveCache {
	elts: ResolvedPos[] = [];
	i = 0;
}

const resolveCacheSize = 12;
const resolveCache = new WeakMap<Node, ResolveCache>();

export class NodeRange {
	constructor(
		readonly $from: ResolvedPos,
		readonly $to: ResolvedPos,
		readonly depth: number
	) {}

	get start() {
		return this.$from.before(this.depth + 1);
	}
	get end() {
		return this.$to.after(this.depth + 1);
	}

	get parent() {
		return this.$from.node(this.depth);
	}
	get startIndex() {
		return this.$from.index(this.depth);
	}
	get endIndex() {
		return this.$to.indexAfter(this.depth);
	}
}

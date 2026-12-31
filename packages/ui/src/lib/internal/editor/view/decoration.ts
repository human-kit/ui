import type { Mark, Node } from '../model/index.js';
import type { Mappable, Mapping } from '../transform/index.js';
import type { EditorView } from './view.js';

export type WidgetConstructor =
	((view: EditorView, getPos: () => number | undefined) => globalThis.Node) | globalThis.Node;

export type DecorationAttrs = {
	nodeName?: string;
	class?: string;
	style?: string;
	[attribute: string]: string | undefined;
};

export type WidgetSpec = {
	side?: number;
	relaxedSide?: boolean;
	marks?: readonly Mark[];
	stopEvent?: (event: Event) => boolean;
	ignoreSelection?: boolean;
	key?: string;
	destroy?: (node: globalThis.Node) => void;
	[key: string]: any;
};

type Kind = 'widget' | 'inline' | 'node';

const NO_SPEC = {};

function sameProps(a: Record<string, any>, b: Record<string, any>) {
	if (a == b) return true;
	for (const name in a) if (a[name] !== b[name]) return false;
	for (const name in b) if (!(name in a)) return false;
	return true;
}

/** What a decoration draws, apart from its place. */
class DecorationType {
	readonly side: number;

	constructor(
		readonly kind: Kind,
		readonly spec: Record<string, any> = NO_SPEC,
		readonly attrs: DecorationAttrs = NO_SPEC,
		readonly toDOM?: WidgetConstructor
	) {
		this.side = spec.side || 0;
	}

	eq(other: DecorationType): boolean {
		return (
			this == other ||
			(this.kind == other.kind &&
				((this.kind == 'widget' && !!this.spec.key && this.spec.key == other.spec.key) ||
					(this.toDOM == other.toDOM &&
						sameProps(this.attrs, other.attrs) &&
						sameProps(this.spec, other.spec))))
		);
	}

	destroy(dom: globalThis.Node) {
		if (this.kind == 'widget') this.spec.destroy?.(dom);
	}
}

export type { DecorationType };

/**
 * Something that the view draws and the document does not hold: attributes on a node or on a range
 * of text, or a widget between two nodes.
 */
export class Decoration {
	constructor(
		readonly from: number,
		readonly to: number,
		/** @internal */ readonly type: DecorationType
	) {}

	/** The same decoration, when it comes from another copy of the classes. */
	static from(decoration: Decoration): Decoration {
		if (decoration instanceof Decoration) return decoration;
		const { from, to, inline, widget, type } = decoration as Decoration;
		return new Decoration(
			from,
			to,
			new DecorationType(
				widget ? 'widget' : inline ? 'inline' : 'node',
				type.spec,
				type.attrs,
				type.toDOM
			)
		);
	}

	static widget(pos: number, toDOM: WidgetConstructor, spec?: WidgetSpec): Decoration {
		return new Decoration(pos, pos, new DecorationType('widget', spec, undefined, toDOM));
	}

	static inline(
		from: number,
		to: number,
		attrs: DecorationAttrs,
		spec?: { inclusiveStart?: boolean; inclusiveEnd?: boolean; [key: string]: any }
	): Decoration {
		return new Decoration(from, to, new DecorationType('inline', spec, attrs));
	}

	static node(
		from: number,
		to: number,
		attrs: DecorationAttrs,
		spec?: Record<string, any>
	): Decoration {
		return new Decoration(from, to, new DecorationType('node', spec, attrs));
	}

	get spec(): Record<string, any> {
		return this.type.spec;
	}

	/** @internal */ get inline() {
		return this.type.kind == 'inline';
	}

	/** @internal */ get widget() {
		return this.type.kind == 'widget';
	}

	/** @internal */ copy(from: number, to: number) {
		return new Decoration(from, to, this.type);
	}

	/** @internal */ eq(other: Decoration) {
		return this.from == other.from && this.to == other.to && this.type.eq(other.type);
	}

	/** The decoration after a change, or `null` when the change removed its place. @internal */
	map(mapping: Mappable): Decoration | null {
		const { spec, side } = this.type;
		let from;
		let to;
		if (this.inline) {
			from = mapping.map(this.from, spec.inclusiveStart ? -1 : 1);
			to = mapping.map(this.to, spec.inclusiveEnd ? 1 : -1);
			if (from >= to) return null;
		} else if (this.widget) {
			const result = mapping.mapResult(this.from, side < 0 ? -1 : 1);
			if (result.deleted) return null;
			from = to = result.pos;
		} else {
			const start = mapping.mapResult(this.from, 1);
			const end = mapping.mapResult(this.to, -1);
			from = start.pos;
			to = end.pos;
			if (start.deleted || end.deleted || from >= to) return null;
		}
		return from == this.from && to == this.to ? this : this.copy(from, to);
	}

	/** Whether the place fits the document: a node decoration must cover one node. @internal */
	fits(doc: Node) {
		if (this.widget) return true;
		if (this.inline) return this.from < this.to;
		const node = doc.nodeAt(this.from);
		return !!node && !node.isText && this.from + node.nodeSize == this.to;
	}
}

const byPos = (a: Decoration, b: Decoration) => a.from - b.from || a.to - b.to;

/**
 * Decorations of a node, sorted by position. The positions count from the start of the content of
 * the node: `forChild` moves them.
 */
export class DecorationSet {
	/** The length of the longest decoration, to find the ones that reach into a range. @internal */
	private readonly reach: number;

	private constructor(/** @internal */ private readonly all: readonly Decoration[]) {
		this.reach = all.reduce((max, { from, to }) => Math.max(max, to - from), 0);
	}

	static readonly empty = new DecorationSet([]);

	static create(doc: Node, decorations: readonly Decoration[]): DecorationSet {
		return DecorationSet.empty.add(doc, decorations);
	}

	private static of(all: readonly Decoration[]) {
		return all.length ? new DecorationSet(all) : DecorationSet.empty;
	}

	forEachSet(f: (set: DecorationSet) => void) {
		f(this);
	}

	/**
	 * The set for the decorations of the plugins. A set from another copy of the classes (an
	 * application that has its own) gives its decorations through `find`.
	 */
	static merge(sets: readonly DecorationSet[]): DecorationSet {
		if (sets.length == 1 && sets[0] instanceof DecorationSet) return sets[0];
		const all: Decoration[] = [];
		const add = (set: DecorationSet) => {
			for (const decoration of set.find()) all.push(Decoration.from(decoration));
		};
		for (const set of sets) {
			// A group of sets has no `find`.
			if ('forEachSet' in set) (set.forEachSet as (f: typeof add) => void)(add);
			else add(set);
		}
		return DecorationSet.of(all.sort(byPos));
	}

	/** The decorations that touch the range, and whose spec passes the test. */
	find(start = 0, end = Infinity, predicate?: (spec: any) => boolean): Decoration[] {
		return this.all.filter(
			({ from, to, type }) => from <= end && to >= start && (!predicate || predicate(type.spec))
		);
	}

	/** The set after a change of the document. */
	map(mapping: Mapping, doc: Node, options?: { onRemove?: (spec: any) => void }): DecorationSet {
		if (!this.all.length || !mapping.maps.length) return this;
		const all: Decoration[] = [];
		for (const decoration of this.all) {
			const mapped = decoration.map(mapping);
			if (mapped?.fits(doc)) all.push(mapped);
			else options?.onRemove?.(decoration.spec);
		}
		return DecorationSet.of(all.sort(byPos));
	}

	add(doc: Node, decorations: readonly Decoration[]): DecorationSet {
		const added = decorations.filter((decoration) => decoration.fits(doc));
		return added.length ? DecorationSet.of([...this.all, ...added].sort(byPos)) : this;
	}

	remove(decorations: readonly Decoration[]): DecorationSet {
		const all = this.all.filter((own) => !decorations.some((other) => own.eq(other)));
		return all.length == this.all.length ? this : DecorationSet.of(all);
	}

	/** @internal */ eq(other: DecorationSet): boolean {
		return (
			this == other ||
			(this.all.length == other.all.length && this.all.every((own, i) => own.eq(other.all[i])))
		);
	}

	/** The decorations in a child node that starts at `offset`. */
	forChild(offset: number, node: Node): DecorationSet {
		const { all } = this;
		if (!all.length || node.isLeaf) return DecorationSet.empty;
		const start = offset + 1;
		const end = start + node.content.size;
		let low = 0;
		let high = all.length;
		while (low < high) {
			const middle = (low + high) >> 1;
			if (all[middle].from < start - this.reach) low = middle + 1;
			else high = middle;
		}
		const inside: Decoration[] = [];
		// The parts of the inline decorations that start or end outside of the node.
		const parts: Decoration[] = [];
		for (; low < all.length && all[low].from <= end; low++) {
			const decoration = all[low];
			const from = Math.max(decoration.from, start);
			const to = Math.min(decoration.to, end);
			if (from == decoration.from && to == decoration.to) {
				inside.push(decoration.copy(from - start, to - start));
			} else if (decoration.inline && from < to) {
				parts.push(decoration.copy(from - start, to - start));
			}
		}
		return DecorationSet.of(parts.length ? [...parts, ...inside].sort(byPos) : inside);
	}

	/** The decorations of the node itself: the ones that no child holds. @internal */
	locals(node: Node): readonly Decoration[] {
		if (!this.all.length) return this.all;
		let index = 0;
		let start = 0;
		return removeOverlap(
			this.all.filter((decoration) => {
				if (decoration.inline && !node.inlineContent) return false;
				let child = node.maybeChild(index);
				while (child && start + child.nodeSize <= decoration.from) {
					start += child.nodeSize;
					child = node.maybeChild(++index);
				}
				return (
					!child ||
					child.isLeaf ||
					decoration.from <= start ||
					decoration.to >= start + child.nodeSize
				);
			})
		);
	}
}

/** Splits the decorations that overlap in part, thus the view can nest them. */
function removeOverlap(all: Decoration[]): Decoration[] {
	const insert = (index: number, decoration: Decoration) => {
		while (index < all.length && byPos(decoration, all[index]) > 0) index++;
		all.splice(index, 0, decoration);
	};
	for (let i = 0; i < all.length - 1; i++) {
		const span = all[i];
		if (span.from == span.to) continue;
		for (let j = i + 1; j < all.length; j++) {
			const next = all[j];
			if (next.from == span.from) {
				if (next.to != span.to) {
					// A longer one from the same place: it splits at the end of this one.
					all[j] = next.copy(next.from, span.to);
					insert(j + 1, next.copy(span.to, next.to));
				}
				continue;
			}
			if (next.from < span.to) {
				all[i] = span.copy(span.from, next.from);
				insert(j, span.copy(next.from, span.to));
			}
			break;
		}
	}
	return all;
}

/** The decorations that the props of the view give now. */
export function viewDecorations(view: EditorView): DecorationSet {
	const found: DecorationSet[] = [];
	view.someProp('decorations', (decorations) => {
		const set = decorations(view.state) as DecorationSet | null | undefined;
		if (set) found.push(set);
	});
	if (view.cursorWrapper) {
		found.push(DecorationSet.create(view.state.doc, [view.cursorWrapper.deco]));
	}
	return found.length ? DecorationSet.merge(found) : DecorationSet.empty;
}

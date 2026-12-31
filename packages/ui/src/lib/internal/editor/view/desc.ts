import { DOMSerializer, Fragment, Mark, type Node, type TagParseRule } from '../model/index.js';
import { isTextSelection } from '../state/index.js';

import { DecorationSet, type Decoration } from './decoration.js';
import { domIndex, type DOMNode, isElt, isText, contains } from './dom.js';
import * as browser from './browser.js';
import type { EditorView } from './view.js';

declare global {
	interface Node {
		pmViewDesc?: ViewDesc;
	}
}

export type ViewMutationRecord = MutationRecord | { type: 'selection'; target: DOMNode };

export interface NodeView {
	dom: HTMLElement;

	contentDOM?: HTMLElement | null;

	update?: (
		node: Node,
		decorations: readonly Decoration[],
		innerDecorations: DecorationSet
	) => boolean;

	multiType?: boolean;

	selectNode?: () => void;

	deselectNode?: () => void;

	setSelection?: (anchor: number, head: number, root: Document | ShadowRoot) => void;

	stopEvent?: (event: Event) => boolean;

	ignoreMutation?: (mutation: ViewMutationRecord) => boolean;

	destroy?: () => void;
}

export interface MarkView {
	dom: HTMLElement;

	contentDOM?: HTMLElement | null;

	update?: (mark: Mark) => boolean;

	ignoreMutation?: (mutation: ViewMutationRecord) => boolean;

	destroy?: () => void;
}

// View descriptions are data structures that describe the DOM that is
// used to represent the editor's content. They are used for:
//
// - Incremental redrawing when the document changes
//
// - Figuring out what part of the document a given DOM position
//   corresponds to
//
// - Wiring in custom implementations of the editing interface for a
//   given node
//
// They form a doubly-linked mutable tree, starting at `view.docView`.

// Bit field used to track DOM damage to a view structure or its
// content.
export const enum Damage {
	None = 0,
	Child = 1, // At least one child has some kind of damage
	ChildList = 2, // Nodes have been added or removed in the child list, or a mark was damaged
	Structure = 4, // The node's own structure or that of a wrapping decoration has been damaged
	Text = 8 // The text content of a text node was changed
}

/**
 * The description of a DOM node. The nodes in a lazy text block (see `NodeViewDesc.lazy`) get
 * theirs here, thus code outside of this module reads `pmViewDesc` only through this function.
 */
export function descOf(dom: DOMNode): ViewDesc | undefined {
	if (dom.pmViewDesc) return dom.pmViewDesc;
	for (let scan = dom.parentNode; scan; scan = scan.parentNode) {
		const desc = scan.pmViewDesc;
		if (!desc) continue;
		if (!(desc instanceof NodeViewDesc) || !desc.lazy) return undefined;
		desc.hydrate();
		return dom.pmViewDesc;
	}
}

const none: readonly Decoration[] = [];

/** The children of a description that never has any. */
const noChildren: ViewDesc[] = [];

const matchesMark = (desc: ViewDesc, mark: Mark): desc is MarkViewDesc =>
	desc instanceof MarkViewDesc && !(desc.damage & Damage.Structure) && desc.mark.eq(mark);

// Superclass for the various kinds of descriptions. Defines their
// basic structure and shared methods.
export class ViewDesc {
	damage = Damage.None;
	declare node: Node | null;

	constructor(
		public parent: ViewDesc | undefined,
		protected kids: ViewDesc[],
		public dom: DOMNode,
		// This is the node that holds the child views. It may be null for
		// descs that don't have children.
		public contentDOM: HTMLElement | null
	) {
		// An expando property on the DOM node provides a link back to its
		// description.
		dom.pmViewDesc = this;
	}

	get children(): ViewDesc[] {
		return this.kids;
	}

	set children(children: ViewDesc[]) {
		this.kids = children;
	}

	// When parsing in-editor content (in domchange.js), we allow
	// descriptions to determine the parse rules that should be used to
	// parse them.
	parseRule(_addedNodes?: readonly DOMNode[]): Omit<TagParseRule, 'tag'> | null {
		return null;
	}

	// Used by the editor's event handler to ignore events that come
	// from certain descs.
	stopEvent(_event: Event) {
		return false;
	}

	// The size of the content represented by this desc.
	get size() {
		let size = 0;
		for (const child of this.children) size += child.size;
		return size;
	}

	// For block nodes, this represents the space taken up by their
	// start/end tokens.
	get border() {
		return 0;
	}

	destroy() {
		this.parent = undefined;
		if (this.dom.pmViewDesc == this) this.dom.pmViewDesc = undefined;
		// Not `children`: a lazy text block has nothing to destroy.
		for (let i = 0; i < this.kids.length; i++) this.kids[i].destroy();
	}

	posBeforeChild(child: ViewDesc): number {
		const { children } = this;
		for (let i = 0, pos = this.posAtStart; ; i++) {
			const cur = children[i];
			if (cur == child) return pos;
			pos += cur.size;
		}
	}

	get posBefore() {
		return this.parent!.posBeforeChild(this);
	}

	get posAtStart() {
		return this.parent ? this.parent.posBeforeChild(this) + this.border : 0;
	}

	get posAfter() {
		return this.posBefore + this.size;
	}

	get posAtEnd() {
		return this.posAtStart + this.size - 2 * this.border;
	}

	localPosFromDOM(dom: DOMNode, offset: number, bias: number): number {
		// If the DOM position is in the content, use the child desc after
		// it to figure out a position.
		if (this.contentDOM && contains(this.contentDOM, dom)) {
			const before = bias < 0;
			const step = before ? 'previousSibling' : 'nextSibling';
			let scan: DOMNode | null;
			let desc: ViewDesc | undefined;
			if (dom == this.contentDOM) {
				scan = dom.childNodes[before ? offset - 1 : offset];
			} else {
				while (dom.parentNode != this.contentDOM) dom = dom.parentNode!;
				scan = dom[step];
			}
			while (scan && !((desc = descOf(scan)) && desc.parent == this)) scan = scan[step];
			if (!scan) return before ? this.posAtStart : this.posAtEnd;
			return this.posBeforeChild(desc!) + (before ? desc!.size : 0);
		}
		// Otherwise, use various heuristics, falling back on the bias
		// parameter, to determine whether to return the position at the
		// start or at the end of this view desc.
		let atEnd;
		if (dom == this.dom && this.contentDOM) {
			atEnd = offset > domIndex(this.contentDOM);
		} else if (
			this.contentDOM &&
			this.contentDOM != this.dom &&
			this.dom.contains(this.contentDOM)
		) {
			const rel = dom.compareDocumentPosition(this.contentDOM);
			if (rel & 16) {
				// this.contentDOM is inside dom
				atEnd = offset > Array.from(dom.childNodes).findIndex((n) => n.contains(this.contentDOM));
			} else {
				// Check if after or before
				atEnd = !(rel & 4);
			}
		} else if (this.dom.firstChild) {
			/** Whether nothing is before (or after) the position in this description. */
			const atEdge = (step: 'previousSibling' | 'nextSibling') => {
				let search = dom;
				while (search != this.dom && !search[step]) search = search.parentNode!;
				return search == this.dom;
			};
			if (offset == 0 && atEdge('previousSibling')) atEnd = false;
			else if (offset == dom.childNodes.length && atEdge('nextSibling')) atEnd = true;
		}
		return (atEnd == null ? bias > 0 : atEnd) ? this.posAtEnd : this.posAtStart;
	}

	// Scan up the dom finding the first desc that is a descendant of
	// this one.
	nearestDesc(dom: DOMNode): ViewDesc | undefined;
	nearestDesc(dom: DOMNode, onlyNodes: true): NodeViewDesc | undefined;
	nearestDesc(dom: DOMNode, onlyNodes: boolean = false) {
		for (let first = true, cur: DOMNode | null = dom; cur; cur = cur.parentNode) {
			const desc = this.getDesc(cur);
			let nodeDOM;
			if (desc && (!onlyNodes || desc.node)) {
				// If dom is outside of this desc's nodeDOM, don't count it.
				if (
					first &&
					(nodeDOM = (desc as NodeViewDesc).nodeDOM) &&
					!(isElt(nodeDOM) ? contains(nodeDOM, dom) : nodeDOM == dom)
				)
					first = false;
				else return desc;
			}
		}
	}

	getDesc(dom: DOMNode) {
		const desc = descOf(dom);
		for (let cur: ViewDesc | undefined = desc; cur; cur = cur.parent) if (cur == this) return desc;
	}

	posFromDOM(dom: DOMNode, offset: number, bias: number) {
		for (let scan: DOMNode | null = dom; scan; scan = scan.parentNode) {
			const desc = this.getDesc(scan);
			if (desc) return desc.localPosFromDOM(dom, offset, bias);
		}
		return -1;
	}

	// Find the desc for the node after the given pos, if any. (When a
	// parent node overrode rendering, there might not be one.)
	descAt(pos: number): NodeViewDesc | undefined {
		const { children } = this;
		for (let i = 0, offset = 0; i < children.length; i++) {
			let child = children[i];
			const end = offset + child.size;
			if (offset == pos && end != offset) {
				while (!child.border && child.children.length) {
					for (let i = 0; i < child.children.length; i++) {
						const inner = child.children[i];
						if (inner.size) {
							child = inner;
							break;
						}
					}
				}
				return child as NodeViewDesc;
			}
			if (pos < end) return child.descAt(pos - offset - child.border);
			offset = end;
		}
	}

	domFromPos(pos: number, side: number): { node: DOMNode; offset: number; atom?: number } {
		if (!this.contentDOM) return { node: this.dom, offset: 0, atom: pos + 1 };
		// First find the position in the child array
		const { children } = this;
		let i = 0;
		let offset = 0;
		for (let curPos = 0; i < children.length; i++) {
			const child = children[i];
			const end = curPos + child.size;
			if (end > pos) {
				offset = pos - curPos;
				break;
			}
			curPos = end;
		}
		// If this points into the middle of a child, call through
		if (offset) return children[i].domFromPos(offset - children[i].border, side);
		// Go back if there were any zero-length widgets with side >= 0 before this point
		for (; i > 0; i--) {
			const prev = children[i - 1];
			if (
				prev.size ||
				!(prev instanceof BufferHackViewDesc || (prev instanceof WidgetViewDesc && prev.side >= 0))
			)
				break;
		}
		// Scan towards the first useable node
		const before = side <= 0;
		let enter = true;
		let child: ViewDesc | undefined;
		for (; ; i += before ? -1 : 1, enter = false) {
			child = children[before ? i - 1 : i];
			if (!child || child.dom.parentNode == this.contentDOM) break;
		}
		if (child && side && enter && !child.border && !child.domAtom)
			return child.domFromPos(before ? child.size : 0, side);
		return {
			node: this.contentDOM,
			offset: child
				? domIndex(child.dom) + (before ? 1 : 0)
				: before
					? 0
					: this.contentDOM.childNodes.length
		};
	}

	// Used to find a DOM range in a single parent for a given changed
	// range.
	parseRange(
		from: number,
		to: number,
		base = 0
	): { node: DOMNode; from: number; to: number; fromOffset: number; toOffset: number } {
		if (this.children.length == 0)
			return {
				node: this.contentDOM!,
				from,
				to,
				fromOffset: 0,
				toOffset: this.contentDOM!.childNodes.length
			};

		let fromOffset = -1;
		let toOffset = -1;
		for (let offset = base, i = 0; ; i++) {
			const child = this.children[i];
			const end = offset + child.size;
			if (fromOffset == -1 && from <= end) {
				const childBase = offset + child.border;
				// FIXME maybe descend mark views to parse a narrower range?
				if (
					from >= childBase &&
					to <= end - child.border &&
					child.node &&
					child.contentDOM &&
					this.contentDOM!.contains(child.contentDOM)
				)
					return child.parseRange(from, to, childBase);

				from = offset;
				for (let j = i; j > 0; j--) {
					const prev = this.children[j - 1];
					if (prev.size && prev.dom.parentNode == this.contentDOM && !prev.emptyChildAt(1)) {
						fromOffset = domIndex(prev.dom) + 1;
						break;
					}
					from -= prev.size;
				}
				if (fromOffset == -1) fromOffset = 0;
			}
			if (fromOffset > -1 && (end > to || i == this.children.length - 1)) {
				to = end;
				for (let j = i + 1; j < this.children.length; j++) {
					const next = this.children[j];
					if (next.size && next.dom.parentNode == this.contentDOM && !next.emptyChildAt(-1)) {
						toOffset = domIndex(next.dom);
						break;
					}
					to += next.size;
				}
				if (toOffset == -1) toOffset = this.contentDOM!.childNodes.length;
				break;
			}
			offset = end;
		}
		return { node: this.contentDOM!, from, to, fromOffset, toOffset };
	}

	emptyChildAt(side: number): boolean {
		if (this.border || !this.contentDOM || !this.children.length) return false;
		const child = this.children[side < 0 ? 0 : this.children.length - 1];
		return child.size == 0 || child.emptyChildAt(side);
	}

	domAfterPos(pos: number): DOMNode {
		const { node, offset } = this.domFromPos(pos, 0);
		if (!isElt(node) || offset == node.childNodes.length)
			throw new RangeError('No node after pos ' + pos);
		return node.childNodes[offset];
	}

	ignoreMutation(mutation: ViewMutationRecord): boolean {
		return !this.contentDOM && mutation.type != 'selection';
	}

	get contentLost() {
		return this.contentDOM && this.contentDOM != this.dom && !this.dom.contains(this.contentDOM);
	}

	markDamage(damage: Damage) {
		if (damage) {
			this.damage |= damage;
			this.markParentDamage();
		}
	}

	markParentDamage() {
		for (let cur: ViewDesc = this; ;) {
			const { parent } = cur;
			if (!parent || parent.damage & Damage.Child) break;
			parent.damage |= Damage.Child;
			cur = parent;
		}
	}

	get domAtom() {
		return false;
	}

	get ignoreForCoords() {
		return false;
	}

	get ignoreForSelection() {
		return false;
	}

	isText(_text: string) {
		return false;
	}
}

// A widget desc represents a widget decoration, which is a DOM node
// drawn between the document nodes.
class WidgetViewDesc extends ViewDesc {
	constructor(
		parent: ViewDesc,
		readonly widget: Decoration,
		view: EditorView,
		pos: number
	) {
		// eslint-disable-next-line prefer-const -- `dom` reads it before the assignment
		let self: WidgetViewDesc;
		let dom = widget.type.toDOM!;
		if (typeof dom == 'function')
			dom = dom(view, () => {
				if (!self) return pos;
				if (self.parent) return self.parent.posBeforeChild(self);
			});
		if (!widget.type.spec.raw) {
			const elt = isElt(dom) ? dom : document.createElement('span');
			if (elt != dom) {
				elt.appendChild(dom);
				dom = elt;
			}
			if (!elt.hasAttribute('contenteditable')) elt.contentEditable = 'false';
			elt.classList.add('ProseMirror-widget');
		}
		super(parent, noChildren, dom, null);
		this.widget = widget;
		self = this;
	}

	parseRule() {
		return { ignore: true };
	}

	stopEvent(event: Event) {
		const stop = this.widget.spec.stopEvent;
		return stop ? stop(event) : false;
	}

	ignoreMutation(mutation: ViewMutationRecord) {
		return mutation.type != 'selection' || this.widget.spec.ignoreSelection;
	}

	destroy() {
		this.widget.type.destroy(this.dom);
		super.destroy();
	}

	get domAtom() {
		return true;
	}

	get ignoreForSelection() {
		return !!this.widget.type.spec.relaxedSide;
	}

	get side() {
		return this.widget.type.side;
	}
}

class CompositionViewDesc extends ViewDesc {
	constructor(
		parent: ViewDesc,
		dom: DOMNode,
		readonly textDOM: Text,
		readonly text: string
	) {
		super(parent, noChildren, dom, null);
	}

	get size() {
		return this.text.length;
	}

	localPosFromDOM(dom: DOMNode, offset: number) {
		if (dom != this.textDOM) return this.posAtStart + (offset ? this.size : 0);
		return this.posAtStart + offset;
	}

	domFromPos(pos: number) {
		return { node: this.textDOM, offset: pos };
	}

	ignoreMutation(mut: ViewMutationRecord) {
		return mut.type === 'characterData' && mut.target.nodeValue == mut.oldValue;
	}
}

// A mark desc represents a mark. May have multiple children,
// depending on how the mark is split. Note that marks are drawn using
// a fixed nesting order, for simplicity and predictability, so in
// some cases they will be split more often than would appear
// necessary.
class MarkViewDesc extends ViewDesc {
	constructor(
		parent: ViewDesc,
		public mark: Mark,
		dom: HTMLElement,
		contentDOM: HTMLElement,
		readonly spec: MarkView
	) {
		super(parent, [], dom, contentDOM);
	}

	static create(parent: ViewDesc, mark: Mark, inline: boolean, view: EditorView) {
		const custom = view.nodeViews[mark.type.name];
		let spec: { dom: HTMLElement; contentDOM?: HTMLElement } =
			custom && (custom as any)(mark, view, inline);
		if (!spec || !spec.dom) spec = renderMark(mark, inline);
		return new MarkViewDesc(
			parent,
			mark,
			spec.dom,
			spec.contentDOM || (spec.dom as HTMLElement),
			spec
		);
	}

	parseRule() {
		if (this.damage & Damage.Structure || this.mark.type.spec.reparseInView) return null;
		return { mark: this.mark.type.name, attrs: this.mark.attrs, contentElement: this.contentDOM! };
	}

	markDamage(damage: Damage) {
		this.damage |= damage;
		this.parent?.markDamage(Damage.ChildList);
	}

	slice(from: number, to: number, view: EditorView) {
		const copy = MarkViewDesc.create(this.parent!, this.mark, true, view);
		let nodes = this.children;
		const size = this.size;
		if (to < size) nodes = replaceNodes(nodes, to, size, view);
		if (from > 0) nodes = replaceNodes(nodes, 0, from, view);
		for (let i = 0; i < nodes.length; i++) nodes[i].parent = copy;
		copy.children = nodes;
		return copy;
	}

	ignoreMutation(mutation: ViewMutationRecord) {
		return this.spec.ignoreMutation
			? this.spec.ignoreMutation(mutation)
			: super.ignoreMutation(mutation);
	}

	destroy() {
		if (this.spec.destroy) this.spec.destroy();
		super.destroy();
	}
}

// Node view descs are the main, most common type of view desc, and
// correspond to an actual node in the document. Unlike mark descs,
// they populate their child array themselves.
export class NodeViewDesc extends ViewDesc {
	/**
	 * The view, while the DOM in this text block has no descriptions yet. Most text blocks of a
	 * document stay so: the block renders straight from its node, and it describes its content
	 * only when something reads `children` (an edit, a selection or a decoration in the block).
	 */
	lazy: EditorView | null = null;

	constructor(
		parent: ViewDesc | undefined,
		public node: Node,
		public outerDeco: readonly Decoration[],
		public innerDeco: DecorationSet,
		dom: DOMNode,
		contentDOM: HTMLElement | null,
		readonly nodeDOM: DOMNode
	) {
		super(parent, contentDOM ? [] : noChildren, dom, contentDOM);
	}

	get children(): ViewDesc[] {
		if (this.lazy) this.hydrate();
		return this.kids;
	}

	set children(children: ViewDesc[]) {
		this.lazy = null;
		this.kids = children;
	}

	/** Describes the DOM of a lazy text block. */
	hydrate() {
		const view = this.lazy!;
		this.lazy = null;
		if (!view.domObserver.changedStructure(this.contentDOM!)) {
			layInline(this, view, true);
		} else if (view.editable) {
			// Something else changed the nodes before they had a description: the block renders again
			// after the change is read.
			this.damage |= Damage.ChildList;
			this.markParentDamage();
		}
	}

	// By default, a node is rendered using the `toDOM` method from the
	// node type spec. But client code can use the `nodeViews` spec to
	// supply a custom node view, which can influence various aspects of
	// the way the node works.
	//
	// (Using subclassing for this was intentionally decided against,
	// since it'd require exposing a whole slew of finicky
	// implementation details to the user code that they probably will
	// never need.)
	static create(
		parent: ViewDesc | undefined,
		node: Node,
		outerDeco: readonly Decoration[],
		innerDeco: DecorationSet,
		view: EditorView,
		pos: number
	) {
		const custom = view.nodeViews[node.type.name];
		let descObj: ViewDesc;
		const spec: NodeView | undefined =
			custom &&
			(custom as any)(
				node,
				view,
				() => {
					// (This is a function that allows the custom view to find its
					// own position)
					if (!descObj) return pos;
					if (descObj.parent) return descObj.parent.posBeforeChild(descObj);
				},
				outerDeco,
				innerDeco
			);

		let dom: DOMNode | undefined = spec && spec.dom;
		let contentDOM = spec && spec.contentDOM;
		if (node.isText) {
			if (!dom) dom = document.createTextNode(node.text!);
			else if (!isText(dom)) throw new RangeError('Text must be rendered as a DOM text node');
		} else if (!dom) {
			({ dom, contentDOM } = renderNode(node));
		}
		if (!contentDOM && !node.isText) markUneditable(dom as HTMLElement, node);

		const nodeDOM = dom;
		dom = applyOuterDeco(dom, outerDeco, node);

		if (spec)
			return (descObj = new CustomNodeViewDesc(
				parent,
				node,
				outerDeco,
				innerDeco,
				dom as HTMLElement,
				contentDOM || null,
				nodeDOM as HTMLElement,
				spec
			));
		else if (node.isText) return new TextViewDesc(parent, node, outerDeco, innerDeco, dom, nodeDOM);
		else
			return new NodeViewDesc(parent, node, outerDeco, innerDeco, dom, contentDOM || null, nodeDOM);
	}

	parseRule(addedNodes?: readonly DOMNode[]) {
		// Experimental kludge to allow opt-in re-parsing of nodes
		if (this.node.type.spec.reparseInView) return null;
		// FIXME the assumption that this can always return the current
		// attrs means that if the user somehow manages to change the
		// attrs in the dom, that won't be picked up. Not entirely sure
		// whether this is a problem
		const rule: Omit<TagParseRule, 'tag'> = { node: this.node.type.name, attrs: this.node.attrs };
		if (this.node.type.whitespace == 'pre') rule.preserveWhitespace = 'full';
		if (!this.contentDOM) {
			rule.getContent = () => this.node.content;
		} else if (!this.contentLost) {
			rule.contentElement = this.contentDOM;
		} else {
			// Chrome likes to randomly recreate parent nodes when
			// backspacing things. When that happens, this tries to find the
			// new parent.
			for (let i = this.children.length - 1; i >= 0; i--) {
				const child = this.children[i];
				if (this.dom.contains(child.dom.parentNode)) {
					rule.contentElement = child.dom.parentNode as HTMLElement;
					break;
				}
			}
			if (!rule.contentElement) {
				const found =
					addedNodes &&
					addedNodes.find(
						(n) => isElt(n) && addedNodes.indexOf(n.parentNode!) < 0 && this.dom.contains(n)
					);
				if (found) rule.contentElement = found as HTMLElement;
				else rule.getContent = () => Fragment.empty;
			}
		}
		return rule;
	}

	matchesNode(node: Node, outerDeco: readonly Decoration[], innerDeco: DecorationSet) {
		return (
			!this.damage &&
			node.eq(this.node) &&
			sameOuterDeco(outerDeco, this.outerDeco) &&
			innerDeco.eq(this.innerDeco)
		);
	}

	get size() {
		return this.node.nodeSize;
	}

	get border() {
		return this.node.isLeaf ? 0 : 1;
	}

	/** Renders the content of a new description. */
	renderChildren(view: EditorView, pos: number) {
		const { node, contentDOM } = this;
		if (
			contentDOM &&
			!contentDOM.firstChild &&
			!(this instanceof CustomNodeViewDesc) &&
			canLayInline(node, this.innerDeco, view)
		) {
			if (layInline(this, view, false)) {
				this.lazy = view;
				return;
			}
			contentDOM.textContent = '';
		}
		this.updateChildren(view, pos);
	}

	// Syncs `this.children` to match `this.node.content` and the local
	// decorations, possibly introducing nesting for marks. Then, in a
	// separate step, syncs the DOM inside `this.contentDOM` to
	// `this.children`.
	updateChildren(view: EditorView, pos: number) {
		const inline = this.node.inlineContent;
		const same = inline ? null : this.unchangedChildren();
		let off = pos + (same ? same.offset : 0);
		const composition = view.composing ? this.localCompositionInfo(view, pos) : null;
		const localComposition = composition && composition.pos > -1 ? composition : null;
		const compositionInChild = composition && composition.pos < 0;
		const updater = new ViewTreeUpdater(
			this,
			localComposition && localComposition.node,
			view,
			same
		);
		const addBuffers = this.node.inlineContent;
		let atBufferPos = addBuffers && this.node.isBlock;
		iterDeco(
			this.node,
			this.innerDeco,
			(widget, i, insideNode) => {
				if (widget.spec.marks) updater.syncToMarks(widget.spec.marks, inline, view, i);
				else if (widget.type.side >= 0 && !insideNode)
					updater.syncToMarks(
						i == this.node.childCount ? Mark.none : this.node.child(i).marks,
						inline,
						view,
						i
					);
				// If the next node is a desc matching this widget, reuse it,
				// otherwise insert the widget as a new view desc.
				updater.placeWidget(widget, view, off);
			},
			(child, outerDeco, innerDeco, i) => {
				// Make sure the wrapping mark descs match the node's marks.
				updater.syncToMarks(child.marks, inline, view, i);
				if (atBufferPos && child.isAtom && !child.isText) updater.addHackNode('IMG', updater.top);
				// Try several strategies for drawing this node
				let compIndex;
				if (updater.findNodeMatch(child, outerDeco, innerDeco, i)) {
					// Found precise match with existing node view
				} else if (
					compositionInChild &&
					view.state.selection.from > off &&
					view.state.selection.to < off + child.nodeSize &&
					(compIndex = updater.findIndexWithChild(composition!.node)) > -1 &&
					updater.updateNodeAt(child, outerDeco, innerDeco, compIndex, view, off)
				) {
					// Updated the specific node that holds the composition
				} else if (updater.updateNextNode(child, outerDeco, innerDeco, view, i, off)) {
					// Could update an existing node to reflect this node
				} else {
					// Add it as a new view
					updater.addNode(child, outerDeco, innerDeco, view, off);
				}
				off += child.nodeSize;
				if (addBuffers) atBufferPos = child.isAtom && !child.isText;
			},
			same
		);
		// Drop all remaining descs after the current position.
		updater.syncToMarks([], inline, view, 0);
		if (this.node.isTextblock) updater.addTextblockHacks();
		updater.destroyRest();

		// Sync the DOM if anything changed
		if (updater.changed || this.damage & Damage.ChildList) {
			// May have to protect focused DOM from being changed if a composition is active
			if (localComposition) this.protectLocalComposition(view, localComposition);
			const all = !same || this.damage & Damage.ChildList;
			renderDescs(
				this.contentDOM!,
				this.children,
				view,
				all ? 0 : same.start,
				this.children.length - (all ? 0 : same.end)
			);
			if (browser.ios) iosHacks(this.dom as HTMLElement);
		}
	}

	/**
	 * The children at the start and at the end that are the same nodes as before. A change of a
	 * long document leaves nearly all of its blocks as they are.
	 */
	unchangedChildren(): UnchangedChildren | null {
		const { innerDeco } = this;
		const { content, size } = this.node.content;
		if (innerDeco.locals(this.node).length) return null;
		const { children } = this;
		const same = (desc: ViewDesc, node: Node, offset: number) =>
			desc instanceof NodeViewDesc &&
			desc.node == node &&
			!desc.damage &&
			!desc.outerDeco.length &&
			innerDeco.forChild(offset, node).eq(desc.innerDeco);
		const max = Math.min(children.length, content.length);
		let start = 0;
		let offset = 0;
		while (start < max && same(children[start], content[start], offset)) {
			offset += content[start++].nodeSize;
		}
		let end = 0;
		let endOffset = size;
		while (end < max - start) {
			const node = content[content.length - 1 - end];
			endOffset -= node.nodeSize;
			if (!same(children[children.length - 1 - end], node, endOffset)) break;
			end++;
		}
		return { start, end, offset };
	}

	localCompositionInfo(
		view: EditorView,
		pos: number
	): { node: Text; pos: number; text: string } | null {
		// Only do something if both the selection and a focused text node
		// are inside of this node
		const { from, to } = view.state.selection;
		if (!isTextSelection(view.state.selection) || from < pos || to > pos + this.node.content.size)
			return null;
		const textNode = view.input.compositionNode;
		if (!textNode || !this.dom.contains(textNode.parentNode)) return null;

		if (this.node.inlineContent) {
			// Find the text in the focused node in the node, stop if it's not
			// there (may have been modified through other means, in which
			// case it should overwritten)
			const text = textNode.nodeValue!;
			const textPos = findTextInFragment(this.node.content, text, from - pos, to - pos);
			return textPos < 0 ? null : { node: textNode, pos: textPos, text };
		} else {
			return { node: textNode, pos: -1, text: '' };
		}
	}

	protectLocalComposition(
		view: EditorView,
		{ node, pos, text }: { node: Text; pos: number; text: string }
	) {
		// The node is already part of a local view desc, leave it there
		if (this.getDesc(node)) return;

		// Create a composition view for the orphaned nodes
		let topNode: DOMNode = node;
		for (; ; topNode = topNode.parentNode!) {
			if (topNode.parentNode == this.contentDOM) break;
			while (topNode.previousSibling) topNode.parentNode!.removeChild(topNode.previousSibling);
			while (topNode.nextSibling) topNode.parentNode!.removeChild(topNode.nextSibling);
			if (topNode.pmViewDesc) topNode.pmViewDesc = undefined;
		}
		const desc = new CompositionViewDesc(this, topNode, node, text);
		view.input.compositionNodes.push(desc);

		// Patch up this.children to contain the composition view
		this.children = replaceNodes(this.children, pos, pos + text.length, view, desc);
	}

	// If this desc must be updated to match the given node decoration,
	// do so and return true. pos is the position before the node, or -1
	// for the document.
	update(
		node: Node,
		outerDeco: readonly Decoration[],
		innerDeco: DecorationSet,
		view: EditorView,
		pos: number
	) {
		if (this.damage & Damage.Structure || !node.sameMarkup(this.node)) return false;
		this.updateInner(node, outerDeco, innerDeco, view, pos);
		return true;
	}

	updateInner(
		node: Node,
		outerDeco: readonly Decoration[],
		innerDeco: DecorationSet,
		view: EditorView,
		pos: number
	) {
		this.updateOuterDeco(outerDeco);
		if (this.lazy) {
			const old = this.node.content;
			const { content } = node;
			if (innerDeco == DecorationSet.empty && content.eq(old)) {
				this.node = node;
				this.damage = Damage.None;
				return;
			}
			if (
				!view.composing &&
				content.firstChild != old.firstChild &&
				content.lastChild != old.lastChild
			) {
				// No node stays at the edges: a new render is faster than a description of the old DOM.
				this.lazy = null;
				this.node = node;
				this.innerDeco = innerDeco;
				this.contentDOM!.textContent = '';
				if (view.trackWrites == this.contentDOM) view.trackWrites = null;
				this.renderChildren(view, pos + 1);
				this.damage = Damage.None;
				return;
			}
			// The DOM matches the old node: describe it before the node changes.
			this.hydrate();
		}
		this.node = node;
		this.innerDeco = innerDeco;
		if (this.contentDOM) this.updateChildren(view, pos + 1);
		this.damage = Damage.None;
	}

	updateOuterDeco(outerDeco: readonly Decoration[]) {
		if (sameOuterDeco(outerDeco, this.outerDeco)) return;
		const needsWrap = !isElt(this.nodeDOM);
		const oldDOM = this.dom;
		this.dom = patchOuterDeco(
			this.dom,
			this.nodeDOM,
			computeOuterDeco(this.outerDeco, this.node, needsWrap),
			computeOuterDeco(outerDeco, this.node, needsWrap)
		);
		if (this.dom != oldDOM) {
			oldDOM.pmViewDesc = undefined;
			this.dom.pmViewDesc = this;
		}
		this.outerDeco = outerDeco;
	}

	// Mark this node as being the selected node.
	selectNode() {
		if (isElt(this.nodeDOM)) {
			this.nodeDOM.classList.add('ProseMirror-selectednode');
			if (this.contentDOM || !this.node.type.spec.draggable) this.nodeDOM.draggable = true;
		}
	}

	// Remove selected node marking from this node.
	deselectNode() {
		if (isElt(this.nodeDOM)) {
			this.nodeDOM.classList.remove('ProseMirror-selectednode');
			if (this.contentDOM || !this.node.type.spec.draggable)
				this.nodeDOM.removeAttribute('draggable');
		}
	}

	get domAtom() {
		return this.node.isAtom;
	}
}

/** The number of children that are the same, and the offset after the first ones. */
type UnchangedChildren = { start: number; end: number; offset: number };

/**
 * Lays the content of a text block that has no decorations and no node views: it creates the DOM
 * and no descriptions, or with `adopt` it describes the DOM that it created before. The DOM is the
 * same as `updateChildren` makes. Returns `false` when the content needs descriptions from the
 * start.
 */
function layInline(block: NodeViewDesc, view: EditorView, adopt: boolean): boolean {
	const { content } = block.node.content;
	// The mark elements around the current position, from the outside in.
	const marks: Mark[] = [];
	const tops: { dom: HTMLElement; desc: ViewDesc; next: DOMNode | null }[] = [];
	let top: (typeof tops)[number] = {
		dom: block.contentDOM!,
		desc: block,
		next: adopt ? block.contentDOM!.firstChild : null
	};
	const place = <T extends DOMNode>(create: () => T): T => {
		if (!adopt) return top.dom.appendChild(create());
		const dom = top.next as DOMNode as T;
		top.next = dom.nextSibling;
		return dom;
	};
	const hack = (name: 'IMG' | 'BR') => {
		const dom = place(() => hackNode(name));
		// The parent is the block also in a mark, as in `addHackNode`.
		if (adopt) top.desc.children.push(new BufferHackViewDesc(block, noChildren, dom, null));
	};

	let afterAtom = true;
	let last: DOMNode | null = null;
	for (const node of content) {
		let keep = 0;
		while (
			keep < marks.length &&
			keep < node.marks.length &&
			marks[keep].eq(node.marks[keep]) &&
			marks[keep].type.spec.spanning !== false
		) {
			keep++;
		}
		if (keep < marks.length) {
			top = tops[keep];
			tops.length = marks.length = keep;
		}
		for (; keep < node.marks.length; keep++) {
			const mark = node.marks[keep];
			let plain = true;
			const dom = place(() => {
				const spec = renderMark(mark, true);
				plain = !spec.contentDOM || spec.contentDOM == spec.dom;
				return spec.dom;
			});
			if (!plain) return false;
			tops.push(top);
			marks.push(mark);
			let desc = top.desc;
			if (adopt) {
				desc = new MarkViewDesc(top.desc, mark, dom, dom, { dom });
				top.desc.children.push(desc);
			}
			top = { dom, desc, next: adopt ? dom.firstChild : null };
		}
		if (node.isText) {
			last = place(() => document.createTextNode(node.text!));
			if (adopt) {
				top.desc.children.push(
					new TextViewDesc(top.desc, node, none, DecorationSet.empty, last, last)
				);
			}
			afterAtom = false;
			continue;
		}
		if (afterAtom && node.isAtom) hack('IMG');
		let plain = true;
		last = place(() => {
			const spec = renderNode(node);
			plain = !spec.contentDOM;
			if (plain) markUneditable(spec.dom, node);
			return spec.dom;
		});
		if (!plain) return false;
		if (adopt) {
			top.desc.children.push(
				new NodeViewDesc(top.desc, node, none, DecorationSet.empty, last, null, last)
			);
		}
		afterAtom = node.isAtom;
	}

	if (adopt) {
		// The nodes after the content are the ones below.
		if (top.next && top.dom != block.contentDOM) hack('IMG');
		if (tops.length) top = tops[0];
		while (top.next) hack(top.next.nodeName as 'IMG' | 'BR');
	} else if (needsBreak(last, content[content.length - 1], view)) {
		if (needsSeparator(last)) hack('IMG');
		if (tops.length) top = tops[0];
		hack('BR');
	}
	return true;
}

/** Whether `layInline` can lay the content of the node. */
function canLayInline(node: Node, innerDeco: DecorationSet, view: EditorView) {
	return (
		node.isTextblock &&
		innerDeco == DecorationSet.empty &&
		node.content.content.every(
			(child) =>
				(child.isText || (child.isLeaf && !view.nodeViews[child.type.name])) &&
				child.marks.every((mark) => !view.nodeViews[mark.type.name])
		)
	);
}

type RenderedSpec = { dom: HTMLElement; contentDOM?: HTMLElement };

const renderNode = (node: Node): RenderedSpec =>
	(DOMSerializer.renderSpec as any)(document, node.type.spec.toDOM!(node), null, node.attrs);
const renderMark = (mark: Mark, inline: boolean): RenderedSpec =>
	(DOMSerializer.renderSpec as any)(
		document,
		mark.type.spec.toDOM!(mark, inline),
		null,
		mark.attrs
	);

/** A node with no content of its own is not editable. */
function markUneditable(dom: HTMLElement, node: Node) {
	// Chrome gets confused by <br contenteditable=false>
	if (dom.nodeName == 'BR') return;
	if (!dom.hasAttribute('contenteditable')) dom.contentEditable = 'false';
	if (node.type.spec.draggable) dom.draggable = true;
}

/**
 * Whether a text block needs a `<br>` at its end, for the browser to give the last line a height.
 * `last` is the DOM of the last node, or `null` in an empty text block.
 */
const needsBreak = (last: DOMNode | null, node: Node | undefined, view: EditorView) =>
	!last ||
	!node!.isText ||
	/\n$/.test(node!.text!) ||
	(view.requiresGeckoHackNode && /\s$/.test(node!.text!));

/** Bugs in the caret of Safari (#1165) and in the mouse selection of Chrome (#1152). */
const needsSeparator = (last: DOMNode | null) =>
	(browser.safari || browser.chrome) && !!last && (last as HTMLElement).contentEditable == 'false';

function hackNode(name: string) {
	const dom = document.createElement(name);
	if (name == 'IMG') {
		dom.className = 'ProseMirror-separator';
		(dom as HTMLImageElement).alt = '';
	} else {
		dom.className = 'ProseMirror-trailingBreak';
	}
	return dom;
}

// Create a view desc for the top-level document node, to be exported
// and used by the view class.
export function docViewDesc(
	doc: Node,
	outerDeco: readonly Decoration[],
	innerDeco: DecorationSet,
	dom: HTMLElement,
	view: EditorView,
	prevOuterDeco?: readonly Decoration[]
): NodeViewDesc {
	if (!prevOuterDeco) applyOuterDeco(dom, outerDeco, doc);
	else
		patchOuterDeco(
			dom,
			dom,
			computeOuterDeco(prevOuterDeco, doc, false),
			computeOuterDeco(outerDeco, doc, false)
		);
	const docView = new NodeViewDesc(undefined, doc, outerDeco, innerDeco, dom, dom, dom);
	if (docView.contentDOM) docView.updateChildren(view, 0);
	return docView;
}

export class TextViewDesc extends NodeViewDesc {
	constructor(
		parent: ViewDesc | undefined,
		node: Node,
		outerDeco: readonly Decoration[],
		innerDeco: DecorationSet,
		dom: DOMNode,
		nodeDOM: DOMNode
	) {
		super(parent, node, outerDeco, innerDeco, dom, null, nodeDOM);
	}

	parseRule() {
		let skip = this.nodeDOM.parentNode;
		while (skip && skip != this.dom && !(skip as any).pmIsDeco) skip = skip.parentNode;
		return { skip: (skip || true) as any };
	}

	update(node: Node, outerDeco: readonly Decoration[], innerDeco: DecorationSet, view: EditorView) {
		if (
			this.damage & Damage.Structure ||
			(this.damage && !this.inParent()) ||
			!node.sameMarkup(this.node)
		)
			return false;
		this.updateOuterDeco(outerDeco);
		if (
			(this.damage & Damage.Text || node.text != this.node.text) &&
			node.text != this.nodeDOM.nodeValue
		) {
			this.nodeDOM.nodeValue = node.text!;
			if (view.trackWrites == this.nodeDOM) view.trackWrites = null;
		}
		this.node = node;
		this.damage = Damage.None;
		return true;
	}

	inParent() {
		const parentDOM = this.parent!.contentDOM;
		for (let n: DOMNode | null = this.nodeDOM; n; n = n.parentNode) if (n == parentDOM) return true;
		return false;
	}

	domFromPos(pos: number) {
		return { node: this.nodeDOM, offset: pos };
	}

	localPosFromDOM(dom: DOMNode, offset: number, bias: number) {
		if (dom == this.nodeDOM) return this.posAtStart + Math.min(offset, this.node.text!.length);
		return super.localPosFromDOM(dom, offset, bias);
	}

	ignoreMutation(_mutation: ViewMutationRecord) {
		return false;
	}

	slice(from: number, to: number, _view?: EditorView) {
		const node = this.node.cut(from, to);
		const dom = document.createTextNode(node.text!);
		return new TextViewDesc(this.parent, node, this.outerDeco, this.innerDeco, dom, dom);
	}

	get domAtom() {
		return false;
	}

	isText(text: string) {
		return this.node.text == text;
	}
}

// A dummy desc used to tag extra BR or IMG nodes created to work
// around contentEditable terribleness.
class BufferHackViewDesc extends ViewDesc {
	parseRule() {
		return { ignore: true };
	}
	get domAtom() {
		return true;
	}
	get ignoreForCoords() {
		return this.dom.nodeName == 'IMG';
	}
}

// A separate subclass is used for customized node views, so that the
// extra checks only have to be made for nodes that are actually
// customized.
export class CustomNodeViewDesc extends NodeViewDesc {
	constructor(
		parent: ViewDesc | undefined,
		node: Node,
		outerDeco: readonly Decoration[],
		innerDeco: DecorationSet,
		dom: HTMLElement,
		contentDOM: HTMLElement | null,
		nodeDOM: HTMLElement,
		readonly spec: NodeView
	) {
		super(parent, node, outerDeco, innerDeco, dom, contentDOM, nodeDOM);
	}

	// A custom `update` method gets to decide whether the update goes
	// through. If it does, and there's a `contentDOM` node, our logic
	// updates the children.
	update(
		node: Node,
		outerDeco: readonly Decoration[],
		innerDeco: DecorationSet,
		view: EditorView,
		pos: number
	) {
		if (this.damage & Damage.Structure) return false;
		if (this.spec.update && (this.node.type == node.type || this.spec.multiType)) {
			const result = this.spec.update(node, outerDeco, innerDeco);
			if (result) this.updateInner(node, outerDeco, innerDeco, view, pos);
			return result;
		} else if (!this.contentDOM && !node.isLeaf) {
			return false;
		} else {
			return super.update(node, outerDeco, innerDeco, view, pos);
		}
	}

	selectNode() {
		if (this.spec.selectNode) this.spec.selectNode();
		else super.selectNode();
	}

	deselectNode() {
		if (this.spec.deselectNode) this.spec.deselectNode();
		else super.deselectNode();
	}

	destroy() {
		if (this.spec.destroy) this.spec.destroy();
		super.destroy();
	}

	stopEvent(event: Event) {
		return this.spec.stopEvent ? this.spec.stopEvent(event) : false;
	}

	ignoreMutation(mutation: ViewMutationRecord) {
		return this.spec.ignoreMutation
			? this.spec.ignoreMutation(mutation)
			: super.ignoreMutation(mutation);
	}
}

// Sync the content of the given DOM node with the nodes associated
// with the given array of view descs, recursing into mark descs
// because this should sync the subtree for a whole node at a time.
function renderDescs(
	parentDOM: HTMLElement,
	descs: readonly ViewDesc[],
	view: EditorView,
	from = 0,
	to = descs.length
) {
	let written = false;
	const count = parentDOM.childNodes.length;
	if (
		count > 100 &&
		descs.length < count / 4 &&
		!view.composing &&
		!descs.some((desc) => desc instanceof CustomNodeViewDesc)
	) {
		// The browser removes all the nodes at once much faster than it removes each one.
		parentDOM.replaceChildren(
			...descs.map((desc) => desc.dom).filter((dom) => dom.parentNode == parentDOM)
		);
		written = true;
	}
	let dom = from ? descs[from - 1].dom.nextSibling : parentDOM.firstChild;
	const end = to < descs.length ? descs[to].dom : null;
	for (let i = from; i < to; i++) {
		const desc = descs[i];
		const childDOM = desc.dom;
		if (childDOM.parentNode == parentDOM) {
			while (childDOM != dom) {
				dom = rm(dom!);
				written = true;
			}
			dom = dom.nextSibling;
		} else {
			written = true;
			// A run of new blocks goes in at once.
			let last = i;
			while (
				last + 1 < to &&
				!descs[last + 1].dom.parentNode &&
				!(descs[last + 1] instanceof MarkViewDesc) &&
				!(desc instanceof MarkViewDesc)
			) {
				last++;
			}
			if (last > i) {
				const run = document.createDocumentFragment();
				for (; i <= last; i++) run.appendChild(descs[i].dom);
				i--;
				parentDOM.insertBefore(run, dom);
			} else {
				parentDOM.insertBefore(childDOM, dom);
			}
		}
		if (desc instanceof MarkViewDesc) {
			const pos = dom ? dom.previousSibling : parentDOM.lastChild;
			renderDescs(desc.contentDOM!, desc.children, view);
			dom = pos ? pos.nextSibling : parentDOM.firstChild;
		}
	}
	while (dom != end) {
		dom = rm(dom!);
		written = true;
	}
	if (written && view.trackWrites == parentDOM) view.trackWrites = null;
}

/** The attributes of one element. `nodeName` is the name of the element around the node. */
type OuterDecoLevel = { [attr: string]: string };

const decoLevel = (nodeName?: string): OuterDecoLevel =>
	Object.assign(Object.create(null), nodeName && { nodeName });

const noDeco = [decoLevel()];

function computeOuterDeco(outerDeco: readonly Decoration[], node: Node, needsWrap: boolean) {
	if (outerDeco.length == 0) return noDeco;

	let top = needsWrap ? noDeco[0] : decoLevel();
	const result = [top];

	for (let i = 0; i < outerDeco.length; i++) {
		const attrs = outerDeco[i].type.attrs;
		if (!attrs) continue;
		if (attrs.nodeName) result.push((top = decoLevel(attrs.nodeName)));

		for (const name in attrs) {
			const val = attrs[name];
			if (val == null) continue;
			if (needsWrap && result.length == 1)
				result.push((top = decoLevel(node.isInline ? 'span' : 'div')));
			if (name == 'class') top.class = (top.class ? top.class + ' ' : '') + val;
			else if (name == 'style') top.style = (top.style ? top.style + ';' : '') + val;
			else if (name != 'nodeName') top[name] = val;
		}
	}

	return result;
}

function patchOuterDeco(
	outerDOM: DOMNode,
	nodeDOM: DOMNode,
	prevComputed: readonly OuterDecoLevel[],
	curComputed: readonly OuterDecoLevel[]
) {
	// Shortcut for trivial case
	if (prevComputed == noDeco && curComputed == noDeco) return nodeDOM;

	let curDOM = nodeDOM;
	for (let i = 0; i < curComputed.length; i++) {
		const deco = curComputed[i];
		let prev = prevComputed[i];
		if (i) {
			let parent: DOMNode | null;
			if (
				prev &&
				prev.nodeName == deco.nodeName &&
				curDOM != outerDOM &&
				(parent = curDOM.parentNode) &&
				parent.nodeName!.toLowerCase() == deco.nodeName
			) {
				curDOM = parent;
			} else {
				parent = document.createElement(deco.nodeName);
				(parent as any).pmIsDeco = true;
				parent.appendChild(curDOM);
				prev = noDeco[0];
				curDOM = parent;
			}
		}
		patchAttributes(curDOM as HTMLElement, prev || noDeco[0], deco);
	}
	return curDOM;
}

function patchAttributes(
	dom: HTMLElement,
	prev: { [name: string]: string },
	cur: { [name: string]: string }
) {
	const special = /^(class|style|nodeName)$/;
	for (const name in prev) if (!special.test(name) && !(name in cur)) dom.removeAttribute(name);
	for (const name in cur)
		if (!special.test(name) && cur[name] != prev[name]) dom.setAttribute(name, cur[name]);
	if (prev.class != cur.class) {
		const classes = (value = '') => value.split(' ').filter(Boolean);
		const before = classes(prev.class);
		const after = classes(cur.class);
		dom.classList.remove(...before.filter((name) => !after.includes(name)));
		dom.classList.add(...after.filter((name) => !before.includes(name)));
		if (dom.classList.length == 0) dom.removeAttribute('class');
	}
	if (prev.style != cur.style) {
		if (prev.style) {
			const prop = /\s*([\w\-\xa1-\uffff]+)\s*:(?:"(?:\\.|[^"])*"|'(?:\\.|[^'])*'|\(.*?\)|[^;])*/g;
			let m;
			while ((m = prop.exec(prev.style))) dom.style.removeProperty(m[1]);
		}
		if (cur.style) dom.style.cssText += cur.style;
	}
}

function applyOuterDeco(dom: DOMNode, deco: readonly Decoration[], node: Node) {
	return patchOuterDeco(dom, dom, noDeco, computeOuterDeco(deco, node, !isElt(dom)));
}

function sameOuterDeco(a: readonly Decoration[], b: readonly Decoration[]) {
	if (a == b) return true;
	if (a.length != b.length) return false;
	for (let i = 0; i < a.length; i++) if (!a[i].type.eq(b[i].type)) return false;
	return true;
}

// Remove a DOM node and return its next sibling.
function rm(dom: DOMNode) {
	const next = dom.nextSibling;
	dom.parentNode!.removeChild(dom);
	return next;
}

// Helper class for incrementally updating a tree of mark descs and
// the widget and node descs inside of them.
class ViewTreeUpdater {
	// Index into `this.top`'s child array, represents the current
	// update position.
	index = 0;
	// When entering a mark, the current top and index are pushed
	// onto this.
	stack: (ViewDesc | number)[] = [];
	// Tracks whether anything was changed
	changed = false;
	preMatch: { index: number; matched: Map<ViewDesc, number>; matches: readonly ViewDesc[] };
	top: ViewDesc;
	// The number of children at the end that stay as they are.
	private readonly tail: number;

	constructor(
		top: NodeViewDesc,
		readonly lock: DOMNode | null,
		private readonly view: EditorView,
		same: UnchangedChildren | null
	) {
		this.top = top;
		this.tail = same ? same.end : 0;
		this.index = same ? same.start : 0;
		this.preMatch = same
			? { index: top.node.childCount, matched: new Map(), matches: noChildren }
			: preMatch(top.node.content, top);
	}

	// The index after the last child that this can change.
	get end() {
		return this.top.children.length - (this.stack.length ? 0 : this.tail);
	}

	// Destroy and remove the children between the given indices in
	// `this.top`.
	destroyBetween(start: number, end: number) {
		if (start == end) return;
		for (let i = start; i < end; i++) this.top.children[i].destroy();
		this.top.children.splice(start, end - start);
		this.changed = true;
	}

	// Destroy all remaining children in `this.top`.
	destroyRest() {
		this.destroyBetween(this.index, this.end);
	}

	// Sync the current stack of mark descs with the given array of
	// marks, reusing existing mark descs when possible.
	syncToMarks(marks: readonly Mark[], inline: boolean, view: EditorView, parentIndex: number) {
		let keep = 0;
		let depth = this.stack.length >> 1;
		const maxKeep = Math.min(depth, marks.length);
		while (
			keep < maxKeep &&
			matchesMark(
				keep == depth - 1 ? this.top : (this.stack[(keep + 1) << 1] as ViewDesc),
				marks[keep]
			) &&
			marks[keep].type.spec.spanning !== false
		)
			keep++;

		while (keep < depth) {
			this.destroyRest();
			this.top.damage = Damage.None;
			this.index = this.stack.pop() as number;
			this.top = this.stack.pop() as ViewDesc;
			depth--;
		}
		while (depth < marks.length) {
			this.stack.push(this.top, this.index + 1);
			let found = -1;
			let scanTo = this.end;
			if (parentIndex < this.preMatch.index) scanTo = Math.min(this.index + 3, scanTo);
			for (let i = this.index; i < scanTo; i++) {
				const next = this.top.children[i];
				if (matchesMark(next, marks[depth]) && !this.isLocked(next.dom)) {
					found = i;
					break;
				}
			}
			// When nothing matches, try to update the mark view at this position
			// in place, so a custom mark view can adapt to a changed mark without
			// re-creating its DOM.
			if (found < 0 && this.index < this.end) {
				const cur = this.top.children[this.index];
				if (
					cur instanceof MarkViewDesc &&
					!(cur.damage & Damage.Structure) &&
					cur.mark.type == marks[depth].type &&
					cur.spec.update &&
					!this.isLocked(cur.dom) &&
					cur.spec.update(marks[depth])
				) {
					cur.mark = marks[depth];
					found = this.index;
					this.changed = true;
				}
			}
			if (found > -1) {
				if (found > this.index) {
					this.changed = true;
					this.destroyBetween(this.index, found);
				}
				this.top = this.top.children[this.index];
			} else {
				const markDesc = MarkViewDesc.create(this.top, marks[depth], inline, view);
				this.top.children.splice(this.index, 0, markDesc);
				this.top = markDesc;
				this.changed = true;
			}
			this.index = 0;
			depth++;
		}
	}

	// Try to find a node desc matching the given data. Skip over it and
	// return true when successful.
	findNodeMatch(
		node: Node,
		outerDeco: readonly Decoration[],
		innerDeco: DecorationSet,
		index: number
	): boolean {
		let found = -1;
		let targetDesc;
		if (
			index >= this.preMatch.index &&
			(targetDesc = this.preMatch.matches[index - this.preMatch.index]).parent == this.top &&
			(targetDesc as NodeViewDesc).matchesNode(node, outerDeco, innerDeco)
		) {
			found = this.top.children.indexOf(targetDesc, this.index);
		} else {
			for (let i = this.index, e = Math.min(this.end, i + 5); i < e; i++) {
				const child = this.top.children[i];
				if (
					child instanceof NodeViewDesc &&
					child.matchesNode(node, outerDeco, innerDeco) &&
					!this.preMatch.matched.has(child)
				) {
					found = i;
					break;
				}
			}
		}
		if (found < 0) return false;
		this.destroyBetween(this.index, found);
		this.index++;
		return true;
	}

	updateNodeAt(
		node: Node,
		outerDeco: readonly Decoration[],
		innerDeco: DecorationSet,
		index: number,
		view: EditorView,
		pos: number
	) {
		const child = this.top.children[index] as NodeViewDesc;
		if (child.damage & Damage.Structure && child.dom == child.contentDOM)
			child.damage = Damage.ChildList;
		if (!child.update(node, outerDeco, innerDeco, view, pos)) return false;
		this.destroyBetween(this.index, index);
		this.index++;
		return true;
	}

	findIndexWithChild(domNode: DOMNode) {
		for (;;) {
			const parent = domNode.parentNode;
			if (!parent) return -1;
			if (parent == this.top.contentDOM) {
				const desc = domNode.pmViewDesc;
				if (desc)
					for (let i = this.index, e = this.end; i < e; i++) {
						if (this.top.children[i] == desc) return i;
					}
				return -1;
			}
			domNode = parent;
		}
	}

	// Try to update the next node, if any, to the given data. Checks
	// pre-matches to avoid overwriting nodes that could still be used.
	updateNextNode(
		node: Node,
		outerDeco: readonly Decoration[],
		innerDeco: DecorationSet,
		view: EditorView,
		index: number,
		pos: number
	): boolean {
		for (let i = this.index, e = this.end; i < e; i++) {
			const next = this.top.children[i];
			if (next instanceof NodeViewDesc) {
				const preMatch = this.preMatch.matched.get(next);
				if (preMatch != null && preMatch != index) return false;
				const nextDOM = next.dom;
				let updated;

				// Can't update if nextDOM is or contains this.lock, except if
				// it's a text node whose content already matches the new text
				// and whose decorations match the new ones.
				const locked =
					this.isLocked(nextDOM) &&
					!(
						node.isText &&
						next.node &&
						next.node.isText &&
						next.nodeDOM.nodeValue == node.text &&
						!(next.damage & Damage.Structure) &&
						sameOuterDeco(outerDeco, next.outerDeco)
					);
				if (!locked && next.update(node, outerDeco, innerDeco, view, pos)) {
					this.destroyBetween(this.index, i);
					if (next.dom != nextDOM) this.changed = true;
					this.index++;
					return true;
				} else if (
					!locked &&
					(updated = this.recreateWrapper(next, node, outerDeco, innerDeco, view, pos))
				) {
					this.destroyBetween(this.index, i);
					this.top.children[this.index] = updated;
					if (updated.contentDOM) {
						updated.damage |= Damage.ChildList;
						updated.updateChildren(view, pos + 1);
						updated.damage = Damage.None;
					}
					this.changed = true;
					this.index++;
					return true;
				}
				break;
			}
		}
		return false;
	}

	// When a node with content is replaced by a different node with
	// identical content, move over its children.
	recreateWrapper(
		next: NodeViewDesc,
		node: Node,
		outerDeco: readonly Decoration[],
		innerDeco: DecorationSet,
		view: EditorView,
		pos: number
	) {
		if (
			next.damage & (Damage.ChildList | Damage.Child) ||
			node.isAtom ||
			!next.children.length ||
			!next.node.content.eq(node.content) ||
			!sameOuterDeco(outerDeco, next.outerDeco) ||
			!innerDeco.eq(next.innerDeco)
		)
			return null;
		const wrapper = NodeViewDesc.create(this.top, node, outerDeco, innerDeco, view, pos);
		if (wrapper.contentDOM) {
			wrapper.children = next.children;
			next.children = [];
			for (const ch of wrapper.children) ch.parent = wrapper;
		}
		next.destroy();
		return wrapper;
	}

	// Insert the node as a newly created node desc.
	addNode(
		node: Node,
		outerDeco: readonly Decoration[],
		innerDeco: DecorationSet,
		view: EditorView,
		pos: number
	) {
		const desc = NodeViewDesc.create(this.top, node, outerDeco, innerDeco, view, pos);
		if (desc.contentDOM) desc.renderChildren(view, pos + 1);
		this.top.children.splice(this.index++, 0, desc);
		this.changed = true;
	}

	placeWidget(widget: Decoration, view: EditorView, pos: number) {
		const next = this.index < this.end ? this.top.children[this.index] : null;
		if (
			next instanceof WidgetViewDesc &&
			!next.damage &&
			widget.type.eq(next.widget.type) &&
			(widget == next.widget || !(next.widget.type.toDOM as DOMNode).parentNode)
		) {
			this.index++;
		} else {
			const desc = new WidgetViewDesc(this.top, widget, view, pos);
			this.top.children.splice(this.index++, 0, desc);
			this.changed = true;
		}
	}

	// Make sure a textblock looks and behaves correctly in
	// contentEditable.
	addTextblockHacks() {
		let lastChild = this.top.children[this.index - 1];
		let parent = this.top;
		while (lastChild instanceof MarkViewDesc) {
			parent = lastChild;
			lastChild = parent.children[parent.children.length - 1];
		}

		const text = lastChild instanceof TextViewDesc;
		if (!text || needsBreak(lastChild.dom, lastChild.node!, this.view)) {
			if (needsSeparator(lastChild && lastChild.dom)) this.addHackNode('IMG', parent);
			this.addHackNode('BR', this.top);
		}
	}

	addHackNode(nodeName: string, parent: ViewDesc) {
		const next = parent == this.top ? parent.children[this.index] : null;
		if (next instanceof BufferHackViewDesc && !next.damage && next.dom.nodeName == nodeName) {
			this.index++;
		} else {
			const hack = new BufferHackViewDesc(this.top, noChildren, hackNode(nodeName), null);
			if (parent != this.top) parent.children.push(hack);
			else parent.children.splice(this.index++, 0, hack);
			this.changed = true;
		}
	}

	isLocked(node: DOMNode) {
		return this.lock && (node == this.lock || (isElt(node) && node.contains(this.lock.parentNode)));
	}
}

// Iterate from the end of the fragment and array of descs to find
// directly matching ones, in order to avoid overeagerly reusing those
// for other nodes.
function preMatch(
	frag: Fragment,
	parentDesc: ViewDesc
): {
	// The fragment index of the first node that is part of the sequence
	// of matched nodes at the end of the fragment.
	index: number;
	// A map from matched descs to fragment indices.
	matched: Map<ViewDesc, number>;
	// The matched descs.
	matches: readonly ViewDesc[];
} {
	let curDesc = parentDesc;
	let descI = curDesc.children.length;
	const stack: number[] = [];
	let fI = frag.childCount;
	const matched = new Map();
	const matches = [];
	outer: while (fI > 0) {
		let desc;
		for (;;) {
			if (descI) {
				const next = curDesc.children[descI - 1];
				if (next instanceof MarkViewDesc) {
					stack.push(descI - 1);
					curDesc = next;
					descI = next.children.length;
				} else {
					desc = next;
					descI--;
					break;
				}
			} else if (curDesc == parentDesc) {
				break outer;
			} else {
				descI = stack.pop()!;
				curDesc = curDesc.parent!;
			}
		}
		const node = desc.node;
		if (!node) continue;
		if (node != frag.child(fI - 1)) break;
		--fI;
		matched.set(desc, fI);
		matches.push(desc);
	}
	return { index: fI, matched, matches: matches.reverse() };
}

function compareSide(a: Decoration, b: Decoration) {
	return a.type.side - b.type.side;
}

// This function abstracts iterating over the nodes and decorations in
// a fragment. Calls `onNode` for each node, with its local and child
// decorations. Splits text nodes when there is a decoration starting
// or ending inside of them. Calls `onWidget` for each widget.
function iterDeco(
	parent: Node,
	deco: DecorationSet,
	onWidget: (widget: Decoration, index: number, insideNode: boolean) => void,
	onNode: (
		node: Node,
		outerDeco: readonly Decoration[],
		innerDeco: DecorationSet,
		index: number
	) => void,
	same: UnchangedChildren | null
) {
	const locals = deco.locals(parent);
	let offset = same ? same.offset : 0;
	// Simple, cheap variant for when there are no local decorations
	if (locals.length == 0) {
		const end = parent.childCount - (same ? same.end : 0);
		for (let i = same ? same.start : 0; i < end; i++) {
			const child = parent.child(i);
			onNode(child, locals, deco.forChild(offset, child), i);
			offset += child.nodeSize;
		}
		return;
	}

	let decoIndex = 0;
	const active = [];
	let restNode = null;
	for (let parentIndex = 0; ;) {
		let widget;
		let widgets;
		while (decoIndex < locals.length && locals[decoIndex].to == offset) {
			const next = locals[decoIndex++];
			if (next.widget) {
				if (!widget) widget = next;
				else (widgets || (widgets = [widget])).push(next);
			}
		}
		if (widget) {
			if (widgets) {
				widgets.sort(compareSide);
				for (let i = 0; i < widgets.length; i++) onWidget(widgets[i], parentIndex, !!restNode);
			} else {
				onWidget(widget, parentIndex, !!restNode);
			}
		}

		let child;
		let index;
		if (restNode) {
			index = -1;
			child = restNode;
			restNode = null;
		} else if (parentIndex < parent.childCount) {
			index = parentIndex;
			child = parent.child(parentIndex++);
		} else {
			break;
		}

		for (let i = 0; i < active.length; i++) if (active[i].to <= offset) active.splice(i--, 1);
		while (
			decoIndex < locals.length &&
			locals[decoIndex].from <= offset &&
			locals[decoIndex].to > offset
		)
			active.push(locals[decoIndex++]);

		let end = offset + child.nodeSize;
		if (child.isText) {
			let cutAt = end;
			if (decoIndex < locals.length && locals[decoIndex].from < cutAt)
				cutAt = locals[decoIndex].from;
			for (let i = 0; i < active.length; i++) if (active[i].to < cutAt) cutAt = active[i].to;
			if (cutAt < end) {
				restNode = child.cut(cutAt - offset);
				child = child.cut(0, cutAt - offset);
				end = cutAt;
				index = -1;
			}
		} else {
			while (decoIndex < locals.length && locals[decoIndex].to < end) decoIndex++;
		}

		const outerDeco =
			child.isInline && !child.isLeaf ? active.filter((d) => !d.inline) : active.slice();
		onNode(child, outerDeco, deco.forChild(offset, child), index);
		offset = end;
	}
}

// List markers in Mobile Safari will mysteriously disappear
// sometimes. This works around that.
function iosHacks(dom: HTMLElement) {
	if (dom.nodeName == 'UL' || dom.nodeName == 'OL') {
		const oldCSS = dom.style.cssText;
		dom.style.cssText = oldCSS + '; list-style: square !important';
		void window.getComputedStyle(dom).listStyle;
		dom.style.cssText = oldCSS;
	}
}

// Find a piece of text in an inline fragment, overlapping from-to
function findTextInFragment(frag: Fragment, text: string, from: number, to: number) {
	for (let i = 0, pos = 0; i < frag.childCount && pos <= to;) {
		const child = frag.child(i++);
		const childStart = pos;
		pos += child.nodeSize;
		if (!child.isText) continue;
		let str = child.text!;
		while (i < frag.childCount) {
			const next = frag.child(i++);
			pos += next.nodeSize;
			if (!next.isText) break;
			str += next.text;
		}
		if (pos >= from) {
			if (pos >= to && str.slice(to - text.length - childStart, to - childStart) == text)
				return to - text.length;
			const found = childStart < to ? str.lastIndexOf(text, to - childStart - 1) : -1;
			if (found >= 0 && found + text.length + childStart >= from) return childStart + found;
			if (
				from == to &&
				str.length >= to + text.length - childStart &&
				str.slice(to - childStart, to - childStart + text.length) == text
			)
				return to;
		}
	}
	return -1;
}

// Replace range from-to in an array of view descs with replacement
// (may be null to just delete). This goes very much against the grain
// of the rest of this code, which tends to create nodes with the
// right shape in one go, rather than messing with them after
// creation, but is necessary in the composition hack.
function replaceNodes(
	nodes: readonly ViewDesc[],
	from: number,
	to: number,
	view: EditorView,
	replacement?: ViewDesc
) {
	const result = [];
	for (let i = 0, off = 0; i < nodes.length; i++) {
		const child = nodes[i];
		const start = off;
		const end = (off += child.size);
		if (start >= to || end <= from) {
			result.push(child);
		} else {
			if (start < from)
				result.push((child as MarkViewDesc | TextViewDesc).slice(0, from - start, view));
			if (replacement) {
				result.push(replacement);
				replacement = undefined;
			}
			if (end > to)
				result.push((child as MarkViewDesc | TextViewDesc).slice(to - start, child.size, view));
		}
	}
	return result;
}

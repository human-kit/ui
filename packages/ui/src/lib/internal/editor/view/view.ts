import {
	NodeSelection,
	type EditorState,
	type Plugin,
	type PluginView,
	type Transaction,
	type Selection,
	isNodeSelection
} from '../state/index.js';
import type { Slice, ResolvedPos, DOMParser, DOMSerializer, Node, Mark } from '../model/index.js';

import {
	scrollRectIntoView,
	posAtCoords,
	coordsAtPos,
	endOfTextblock,
	storeScrollPos,
	resetScrollPos,
	focusPreventScroll
} from './coords.js';
import {
	docViewDesc,
	type ViewDesc,
	type NodeView,
	type NodeViewDesc,
	type MarkView
} from './desc.js';
import {
	initInput,
	destroyInput,
	dispatchEvent,
	ensureListeners,
	clearComposition,
	InputState,
	doPaste,
	Dragging,
	findCompositionNode
} from './input.js';
import { DOMSelState } from './selection.js';
import { Decoration, viewDecorations, type DecorationSet } from './decoration.js';
import { DOMObserver } from './observer.js';
import { serializeForClipboard } from './clipboard.js';
import { type DOMSelection, type DOMNode, clearReusedRange, isElt } from './dom.js';
import * as browser from './browser.js';

export class EditorView {
	/** @internal */ _props: DirectEditorProps;
	/** @internal */ private directPlugins: readonly Plugin[];
	/** @internal */ private _root: Document | ShadowRoot | null = null;
	/** @internal */ focused = false;
	/** @internal */ trackWrites: DOMNode | null = null;
	/** @internal */ private mounted = false;
	/** @internal */ markCursor: readonly Mark[] | null = null;
	/** @internal */ cursorWrapper: { dom: DOMNode; deco: Decoration } | null = null;
	/** @internal */ nodeViews: NodeViewSet;
	/** @internal */ lastSelectedViewDesc: ViewDesc | undefined = undefined;
	/** @internal */ docView: NodeViewDesc;
	/** @internal */ input = new InputState();
	/** @internal */ private prevDirectPlugins: readonly Plugin[] = [];
	/** @internal */ private pluginViews: PluginView[] = [];
	/** @internal */ domObserver: DOMObserver;
	/** @internal */ domSel: DOMSelState;
	/** @internal */ requiresGeckoHackNode: boolean = false;

	public state: EditorState;

	constructor(
		place: null | DOMNode | ((editor: HTMLElement) => void) | { mount: HTMLElement },
		props: DirectEditorProps
	) {
		this._props = props;
		this.state = props.state;
		this.directPlugins = props.plugins || [];
		this.directPlugins.forEach(checkStateComponent);

		this.dispatch = this.dispatch.bind(this);

		this.dom = (place && (place as { mount: HTMLElement }).mount) || document.createElement('div');
		if (place) {
			if ((place as DOMNode).appendChild) (place as DOMNode).appendChild(this.dom);
			else if (typeof place == 'function') place(this.dom);
			else if ((place as { mount: HTMLElement }).mount) this.mounted = true;
		}

		this.editable = getEditable(this);
		updateCursorWrapper(this);
		this.nodeViews = buildNodeViews(this);
		this.docView = docViewDesc(
			this.state.doc,
			computeDocDeco(this),
			viewDecorations(this),
			this.dom,
			this
		);

		this.domObserver = new DOMObserver(this);
		this.domSel = new DOMSelState(this);
		this.domObserver.start();
		this.domSel.read();
		initInput(this);
		this.updatePluginViews();
	}

	readonly dom: HTMLElement;

	editable: boolean;

	dragging: null | { slice: Slice; move: boolean } = null;

	get composing() {
		return this.input.composing;
	}

	get props() {
		if (this._props.state != this.state) {
			const prev = this._props;
			this._props = {} as any;
			for (const name in prev) (this._props as any)[name] = (prev as any)[name];
			this._props.state = this.state;
		}
		return this._props;
	}

	update(props: DirectEditorProps) {
		if (props.handleDOMEvents != this._props.handleDOMEvents) ensureListeners(this);
		const prevProps = this._props;
		this._props = props;
		if (props.plugins) {
			props.plugins.forEach(checkStateComponent);
			this.directPlugins = props.plugins;
		}
		this.updateStateInner(props.state, prevProps);
	}

	setProps(props: Partial<DirectEditorProps>) {
		const updated = {} as DirectEditorProps;
		for (const name in this._props) (updated as any)[name] = (this._props as any)[name];
		updated.state = this.state;
		for (const name in props) (updated as any)[name] = (props as any)[name];
		this.update(updated);
	}

	updateState(state: EditorState) {
		this.updateStateInner(state, this._props);
	}

	/** @internal */ private updateStateInner(state: EditorState, prevProps: DirectEditorProps) {
		const prev = this.state;
		let redraw = false;
		let updateSel = false;
		// When stored marks are added, stop composition, so that they can
		// be displayed.
		if (state.storedMarks && this.composing) {
			clearComposition(this);
			updateSel = true;
		}
		this.state = state;
		const pluginsChanged =
			prev.plugins != state.plugins || this._props.plugins != prevProps.plugins;
		if (
			pluginsChanged ||
			this._props.plugins != prevProps.plugins ||
			this._props.nodeViews != prevProps.nodeViews
		) {
			const nodeViews = buildNodeViews(this);
			if (changedNodeViews(nodeViews, this.nodeViews)) {
				this.nodeViews = nodeViews;
				redraw = true;
			}
		}
		if (pluginsChanged || prevProps.handleDOMEvents != this._props.handleDOMEvents) {
			ensureListeners(this);
		}

		this.editable = getEditable(this);
		updateCursorWrapper(this);
		const innerDeco = viewDecorations(this);
		const outerDeco = computeDocDeco(this);

		const scroll =
			prev.plugins != state.plugins && !prev.doc.eq(state.doc)
				? 'reset'
				: (state as any).scrollToSelection > (prev as any).scrollToSelection
					? 'to selection'
					: 'preserve';
		const updateDoc = redraw || !this.docView.matchesNode(state.doc, outerDeco, innerDeco);
		if (
			updateDoc ||
			!state.selection.eq(prev.selection) ||
			(!this.domSel.synced && this.domSel.active)
		)
			updateSel = true;
		const oldScrollPos =
			scroll == 'preserve' &&
			updateSel &&
			this.dom.style.overflowAnchor == null &&
			storeScrollPos(this);

		if (updateSel)
			this.domObserver.stopped(() => {
				// Work around an issue in Chrome where changing the DOM around
				// an active selection puts it into a broken state where the
				// thing the user sees differs from the selection reported by
				// the Selection object (#710, #973, #1011, #1013, #1035).
				let forceSelUpdate =
					updateDoc &&
					browser.chrome &&
					!this.composing &&
					!prev.selection.empty &&
					!state.selection.empty &&
					selectionContextChanged(prev.selection, state.selection);
				if (updateDoc) {
					// If the node that the selection points into is written to,
					// Chrome sometimes starts misreporting the selection, so this
					// tracks that and forces a selection reset when our update
					// did write to the node.
					const chromeKludge = browser.chrome
						? (this.trackWrites = this.domSel.range.focusNode)
						: null;
					if (this.composing) this.input.compositionNode = findCompositionNode(this);
					if (redraw || !this.docView.update(state.doc, outerDeco, innerDeco, this, -1)) {
						const prevOuter = this.docView.outerDeco;
						this.docView.destroy();
						this.docView = docViewDesc(state.doc, outerDeco, innerDeco, this.dom, this, prevOuter);
					}
					if (chromeKludge && (!this.trackWrites || !this.dom.contains(this.trackWrites)))
						forceSelUpdate = true;
				}
				this.domSel.sync(forceSelUpdate);
			});

		this.updatePluginViews(prev);
		if ((this.dragging as Dragging)?.node && !prev.doc.eq(state.doc))
			this.updateDraggedNode(this.dragging as Dragging, prev);

		if (scroll == 'reset') {
			this.dom.scrollTop = 0;
		} else if (scroll == 'to selection') {
			this.scrollToSelection();
		} else if (oldScrollPos) {
			resetScrollPos(oldScrollPos);
		}
	}

	/** @internal */ scrollToSelection() {
		const startDOM = this.domSel.range.focusNode;
		if (!startDOM || !this.domSel.active) {
			// Ignore selections outside the editor
		} else if (this.someProp('handleScrollToSelection', (f) => f(this))) {
			// Handled
		} else if (isNodeSelection(this.state.selection)) {
			const target = this.docView.domAfterPos(this.state.selection.from);
			if (isElt(target)) scrollRectIntoView(this, target.getBoundingClientRect(), startDOM);
		} else {
			scrollRectIntoView(this, this.coordsAtPos(this.state.selection.head, 1), startDOM);
		}
	}

	/** @internal */ private destroyPluginViews() {
		let view;
		while ((view = this.pluginViews.pop())) if (view.destroy) view.destroy();
	}

	/** @internal */ private updatePluginViews(prevState?: EditorState) {
		if (
			!prevState ||
			prevState.plugins != this.state.plugins ||
			this.directPlugins != this.prevDirectPlugins
		) {
			this.prevDirectPlugins = this.directPlugins;
			this.destroyPluginViews();
			for (let i = 0; i < this.directPlugins.length; i++) {
				const plugin = this.directPlugins[i];
				if (plugin.spec.view) this.pluginViews.push(plugin.spec.view(this));
			}
			for (let i = 0; i < this.state.plugins.length; i++) {
				const plugin = this.state.plugins[i];
				if (plugin.spec.view) this.pluginViews.push(plugin.spec.view(this));
			}
		} else {
			for (let i = 0; i < this.pluginViews.length; i++) {
				const pluginView = this.pluginViews[i];
				if (pluginView.update) pluginView.update(this, prevState);
			}
		}
	}

	/** @internal */ private updateDraggedNode(dragging: Dragging, prev: EditorState) {
		const sel = dragging.node!;
		let found = -1;
		if (sel.from < this.state.doc.content.size && this.state.doc.nodeAt(sel.from) == sel.node) {
			found = sel.from;
		} else {
			const movedPos = sel.from + (this.state.doc.content.size - prev.doc.content.size);
			const moved =
				movedPos > 0 && movedPos < this.state.doc.content.size && this.state.doc.nodeAt(movedPos);
			if (moved == sel.node) found = movedPos;
		}
		this.dragging = new Dragging(
			dragging.slice,
			dragging.move,
			found < 0 ? undefined : NodeSelection.create(this.state.doc, found)
		);
	}

	someProp<PropName extends keyof EditorProps, Result>(
		propName: PropName,
		f: (value: NonNullable<EditorProps[PropName]>) => Result
	): Result | undefined;
	someProp<PropName extends keyof EditorProps>(
		propName: PropName
	): NonNullable<EditorProps[PropName]> | undefined;
	someProp<PropName extends keyof EditorProps, Result>(
		propName: PropName,
		f?: (value: NonNullable<EditorProps[PropName]>) => Result
	): Result | undefined {
		const prop = this._props && this._props[propName];
		let value;
		if (prop != null && (value = f ? f(prop as any) : prop)) return value as any;
		for (let i = 0; i < this.directPlugins.length; i++) {
			const prop = this.directPlugins[i].props[propName];
			if (prop != null && (value = f ? f(prop as any) : prop)) return value as any;
		}
		const plugins = this.state.plugins;
		if (plugins)
			for (let i = 0; i < plugins.length; i++) {
				const prop = plugins[i].props[propName];
				if (prop != null && (value = f ? f(prop as any) : prop)) return value as any;
			}
	}

	hasFocus() {
		return this.root.activeElement == this.dom;
	}

	focus() {
		if (this.editable) focusPreventScroll(this.dom);
		this.domSel.sync();
	}

	get root(): Document | ShadowRoot {
		const connected = this.dom.isConnected !== false;
		if (!connected) this._root = null;

		const cached = this._root;
		if (cached == null && connected)
			for (let search = this.dom.parentNode; search; search = search.parentNode) {
				if (search.nodeType == 9 || (search.nodeType == 11 && (search as any).host)) {
					if (!(search as any).getSelection)
						Object.getPrototypeOf(search).getSelection = () =>
							(search as DOMNode).ownerDocument!.getSelection();
					return (this._root = search as Document | ShadowRoot);
				}
			}
		return cached || document;
	}

	updateRoot() {
		this._root = null;
	}

	posAtCoords(coords: {
		left: number;
		top: number;
	}): { pos: number; inside: number; affinity: -1 | 0 | 1 } | null {
		return posAtCoords(this, coords);
	}

	coordsAtPos(pos: number, side = 1): { left: number; right: number; top: number; bottom: number } {
		return coordsAtPos(this, pos, side);
	}

	domAtPos(pos: number, side = 0): { node: DOMNode; offset: number } {
		return this.docView.domFromPos(pos, side);
	}

	nodeDOM(pos: number): DOMNode | null {
		const desc = this.docView.descAt(pos);
		return desc ? desc.nodeDOM : null;
	}

	posAtDOM(node: DOMNode, offset: number, bias = -1): number {
		const pos = this.docView.posFromDOM(node, offset, bias);
		if (pos == null) throw new RangeError('DOM position not inside the editor');
		return pos;
	}

	endOfTextblock(
		dir: 'up' | 'down' | 'left' | 'right' | 'forward' | 'backward',
		state?: EditorState
	): boolean {
		return endOfTextblock(this, state || this.state, dir);
	}

	pasteHTML(html: string, event?: ClipboardEvent) {
		return doPaste(this, '', html, false, event || new ClipboardEvent('paste'));
	}

	pasteText(text: string, event?: ClipboardEvent) {
		return doPaste(this, text, null, true, event || new ClipboardEvent('paste'));
	}

	serializeForClipboard(slice: Slice): { dom: HTMLElement; text: string; slice: Slice } {
		return serializeForClipboard(this, slice);
	}

	destroy() {
		if (!this.docView) return;
		destroyInput(this); // disconnects this.domObserver
		this.domSel.destroy();
		this.destroyPluginViews();
		if (this.mounted) {
			// The content goes first: a change of the attributes is slow on a full element.
			this.dom.textContent = '';
			this.docView.updateOuterDeco([]);
		} else if (this.dom.parentNode) {
			this.dom.parentNode.removeChild(this.dom);
		}
		this.docView.destroy();
		(this as any).docView = null;
		clearReusedRange();
	}

	get isDestroyed() {
		return this.docView == null;
	}

	dispatchEvent(event: Event) {
		return dispatchEvent(this, event);
	}

	declare dispatch: (tr: Transaction) => void;

	/** @internal */ domSelection(): DOMSelection | null {
		return (this.root as Document).getSelection();
	}
}

EditorView.prototype.dispatch = function (tr: Transaction) {
	const dispatchTransaction = this._props.dispatchTransaction;
	if (dispatchTransaction) dispatchTransaction.call(this, tr);
	else this.updateState(this.state.apply(tr));
};

function computeDocDeco(view: EditorView) {
	const attrs: { [name: string]: string } = {
		class: 'ProseMirror',
		contenteditable: String(view.editable)
	};

	view.someProp('attributes', (value) => {
		if (typeof value == 'function') value = value(view.state);
		if (value)
			for (const attr in value) {
				if (attr == 'class') attrs.class += ' ' + value[attr];
				else if (attr == 'style')
					attrs.style = (attrs.style ? attrs.style + ';' : '') + value[attr];
				else if (!attrs[attr] && attr != 'contenteditable' && attr != 'nodeName')
					attrs[attr] = String(value[attr]);
			}
	});
	if (!attrs.translate) attrs.translate = 'no';

	const deco = Decoration.node(0, view.state.doc.content.size, attrs);
	// The same array while the attributes are the same: the view compares it more than once.
	const old = view.docView?.outerDeco;
	return old?.length == 1 && old[0].type.eq(deco.type) ? old : [deco];
}

function updateCursorWrapper(view: EditorView) {
	if (view.markCursor) {
		const dom = document.createElement('img');
		dom.className = 'ProseMirror-separator';
		dom.setAttribute('mark-placeholder', 'true');
		dom.setAttribute('alt', '');
		view.cursorWrapper = {
			dom,
			deco: Decoration.widget(view.state.selection.from, dom, {
				raw: true,
				marks: view.markCursor
			} as any)
		};
	} else {
		view.cursorWrapper = null;
	}
}

function getEditable(view: EditorView) {
	return !view.someProp('editable', (value) => value(view.state) === false);
}

function selectionContextChanged(sel1: Selection, sel2: Selection) {
	const depth = Math.min(sel1.$anchor.sharedDepth(sel1.head), sel2.$anchor.sharedDepth(sel2.head));
	return sel1.$anchor.start(depth) != sel2.$anchor.start(depth);
}

function buildNodeViews(view: EditorView) {
	const result: NodeViewSet = Object.create(null);
	function add(obj: NodeViewSet) {
		for (const prop in obj)
			if (!Object.prototype.hasOwnProperty.call(result, prop)) result[prop] = obj[prop];
	}
	view.someProp('nodeViews', add);
	view.someProp('markViews', add);
	return result;
}

function changedNodeViews(a: NodeViewSet, b: NodeViewSet) {
	let nA = 0;
	let nB = 0;
	for (const prop in a) {
		if (a[prop] != b[prop]) return true;
		nA++;
	}
	for (const _ in b) nB++;
	return nA != nB;
}

function checkStateComponent(plugin: Plugin) {
	if (plugin.spec.state || plugin.spec.filterTransaction || plugin.spec.appendTransaction)
		throw new RangeError('Plugins passed directly to the view must not have a state component');
}

export type NodeViewConstructor = (
	node: Node,
	view: EditorView,
	getPos: () => number | undefined,
	decorations: readonly Decoration[],
	innerDecorations: DecorationSet
) => NodeView;

export type MarkViewConstructor = (mark: Mark, view: EditorView, inline: boolean) => MarkView;

type NodeViewSet = { [name: string]: NodeViewConstructor | MarkViewConstructor };

export interface DOMEventMap extends HTMLElementEventMap {
	[event: string]: any;
}

export interface EditorProps<P = any> {
	handleDOMEvents?: {
		[event in keyof DOMEventMap]?: (
			this: P,
			view: EditorView,
			event: DOMEventMap[event]
		) => boolean | void;
	};

	handleKeyDown?: (this: P, view: EditorView, event: KeyboardEvent) => boolean | void;

	handleKeyPress?: (this: P, view: EditorView, event: KeyboardEvent) => boolean | void;

	handleTextInput?: (
		this: P,
		view: EditorView,
		from: number,
		to: number,
		text: string,
		deflt: () => Transaction
	) => boolean | void;

	handleClickOn?: (
		this: P,
		view: EditorView,
		pos: number,
		node: Node,
		nodePos: number,
		event: MouseEvent,
		direct: boolean
	) => boolean | void;

	handleClick?: (this: P, view: EditorView, pos: number, event: MouseEvent) => boolean | void;

	handleDoubleClickOn?: (
		this: P,
		view: EditorView,
		pos: number,
		node: Node,
		nodePos: number,
		event: MouseEvent,
		direct: boolean
	) => boolean | void;

	handleDoubleClick?: (this: P, view: EditorView, pos: number, event: MouseEvent) => boolean | void;

	handleTripleClickOn?: (
		this: P,
		view: EditorView,
		pos: number,
		node: Node,
		nodePos: number,
		event: MouseEvent,
		direct: boolean
	) => boolean | void;

	handleTripleClick?: (this: P, view: EditorView, pos: number, event: MouseEvent) => boolean | void;

	handlePaste?: (this: P, view: EditorView, event: ClipboardEvent, slice: Slice) => boolean | void;

	handleDrop?: (
		this: P,
		view: EditorView,
		event: DragEvent,
		slice: Slice,
		moved: boolean
	) => boolean | void;

	handleScrollToSelection?: (this: P, view: EditorView) => boolean;

	dragCopies?: (event: DragEvent) => boolean;

	createSelectionBetween?: (
		this: P,
		view: EditorView,
		anchor: ResolvedPos,
		head: ResolvedPos
	) => Selection | null;

	adjustSelectionFromDOM?: (this: P, view: EditorView, selection: Selection) => Selection;

	domParser?: DOMParser;

	transformPastedHTML?: (this: P, html: string, view: EditorView) => string;

	/** @internal Changes the elements of a paste of HTML, before the parser reads them. */
	transformPastedDOM?: (this: P, dom: HTMLElement, view: EditorView) => void;

	clipboardParser?: DOMParser;

	transformPastedText?: (this: P, text: string, plain: boolean, view: EditorView) => string;

	clipboardTextParser?: (
		this: P,
		text: string,
		$context: ResolvedPos,
		plain: boolean,
		view: EditorView
	) => Slice;

	transformPasted?: (this: P, slice: Slice, view: EditorView, plain: boolean) => Slice;

	transformCopied?: (this: P, slice: Slice, view: EditorView) => Slice;

	nodeViews?: { [node: string]: NodeViewConstructor };

	markViews?: { [mark: string]: MarkViewConstructor };

	clipboardSerializer?: DOMSerializer;

	clipboardTextSerializer?: (this: P, content: Slice, view: EditorView) => string;

	decorations?: (this: P, state: EditorState) => DecorationSet | null | undefined;

	editable?: (this: P, state: EditorState) => boolean;

	attributes?: { [name: string]: string } | ((state: EditorState) => { [name: string]: string });

	scrollThreshold?: number | { top: number; right: number; bottom: number; left: number };

	scrollMargin?: number | { top: number; right: number; bottom: number; left: number };
}

export interface DirectEditorProps extends EditorProps {
	state: EditorState;

	plugins?: readonly Plugin[];

	dispatchTransaction?: (tr: Transaction) => void;
}

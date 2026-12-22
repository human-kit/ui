import { Transform, type Step } from '../transform/index.js';
import { Mark, type MarkType, type Node, type Slice } from '../model/index.js';
import type { EditorView } from '../view/index.js';
import { Selection } from './selection.js';
import type { Plugin } from './plugin.js';
import type { EditorState } from './state.js';

export type Command = (
	state: EditorState,
	dispatch?: (tr: Transaction) => void,
	view?: EditorView
) => boolean;

/**
 * A name, a plugin or a plugin key. The type is open because the plugins and the keys of an
 * application can come from its own copy of the classes.
 */
type MetaKey = string | object;

const metaName = (key: MetaKey) => (typeof key == 'string' ? key : (key as Plugin).key);

const UPDATED_SEL = 1;
const UPDATED_MARKS = 2;
const UPDATED_SCROLL = 4;

export class Transaction extends Transform {
	time: number;

	/** @internal */ private curSelection: Selection;
	// The step count for which the current selection is valid.
	/** @internal */ private curSelectionFor = 0;
	// Bitfield to track which aspects of the state were updated by
	// this transaction.
	/** @internal */ private updated = 0;
	// Object used to store metadata properties for the transaction.
	/** @internal */ private meta: { [name: string]: any } = Object.create(null);

	storedMarks: readonly Mark[] | null;

	constructor(state: EditorState) {
		super(state.doc);
		this.time = Date.now();
		this.curSelection = state.selection;
		this.storedMarks = state.storedMarks;
	}

	get selection(): Selection {
		if (this.curSelectionFor < this.steps.length) {
			this.curSelection = this.curSelection.map(this.doc, this.mapping.slice(this.curSelectionFor));
			this.curSelectionFor = this.steps.length;
		}
		return this.curSelection;
	}

	setSelection(selection: Selection): this {
		if (selection.$from.doc != this.doc)
			throw new RangeError('Selection passed to setSelection must point at the current document');
		this.curSelection = selection;
		this.curSelectionFor = this.steps.length;
		this.updated = (this.updated | UPDATED_SEL) & ~UPDATED_MARKS;
		this.storedMarks = null;
		return this;
	}

	get selectionSet() {
		return (this.updated & UPDATED_SEL) > 0;
	}

	setStoredMarks(marks: readonly Mark[] | null): this {
		this.storedMarks = marks;
		this.updated |= UPDATED_MARKS;
		return this;
	}

	ensureMarks(marks: readonly Mark[]): this {
		if (!Mark.sameSet(this.storedMarks || this.selection.$from.marks(), marks))
			this.setStoredMarks(marks);
		return this;
	}

	addStoredMark(mark: Mark): this {
		return this.ensureMarks(mark.addToSet(this.storedMarks || this.selection.$head.marks()));
	}

	removeStoredMark(mark: Mark | MarkType): this {
		return this.ensureMarks(mark.removeFromSet(this.storedMarks || this.selection.$head.marks()));
	}

	get storedMarksSet() {
		return (this.updated & UPDATED_MARKS) > 0;
	}

	/** @internal */ addStep(step: Step, doc: Node) {
		super.addStep(step, doc);
		this.updated = this.updated & ~UPDATED_MARKS;
		this.storedMarks = null;
	}

	setTime(time: number): this {
		this.time = time;
		return this;
	}

	replaceSelection(slice: Slice): this {
		this.selection.replace(this, slice);
		return this;
	}

	replaceSelectionWith(node: Node, inheritMarks = true): this {
		const selection = this.selection;
		if (inheritMarks)
			node = node.mark(
				this.storedMarks ||
					(selection.empty
						? selection.$from.marks()
						: selection.$from.marksAcross(selection.$to) || Mark.none)
			);
		selection.replaceWith(this, node);
		return this;
	}

	deleteSelection(): this {
		this.selection.replace(this);
		return this;
	}

	insertText(text: string, from?: number, to?: number): this {
		const schema = this.doc.type.schema;
		if (from == null) {
			if (!text) return this.deleteSelection();
			return this.replaceSelectionWith(schema.text(text), true);
		} else {
			if (to == null) to = from;
			if (!text) return this.deleteRange(from, to);
			let marks = this.storedMarks;
			if (!marks) {
				const $from = this.doc.resolve(from);
				marks = to == from ? $from.marks() : $from.marksAcross(this.doc.resolve(to));
			}
			this.replaceRangeWith(from, to, schema.text(text, marks));
			if (!this.selection.empty && this.selection.to == from + text.length)
				this.setSelection(Selection.near(this.selection.$to));
			return this;
		}
	}

	setMeta(key: MetaKey, value: any): this {
		this.meta[metaName(key)] = value;
		return this;
	}

	getMeta(key: MetaKey) {
		return this.meta[metaName(key)];
	}

	get isGeneric() {
		for (const _ in this.meta) return false;
		return true;
	}

	scrollIntoView(): this {
		this.updated |= UPDATED_SCROLL;
		return this;
	}

	get scrolledIntoView() {
		return (this.updated & UPDATED_SCROLL) > 0;
	}
}

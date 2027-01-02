import { getContext, setContext, tick, untrack } from 'svelte';
import {
	DOMParser as ProseMirrorDOMParser,
	type Slice
} from '../../internal/editor/model/index.js';
import type { Node as ProseMirrorNode, Schema } from '../../internal/editor/model/index.js';
import { history } from '../../internal/editor/history.js';
import {
	EditorState,
	TextSelection,
	type Plugin,
	type Transaction
} from '../../internal/editor/state/index.js';
import { EditorView } from '../../internal/editor/view/index.js';
import { announcePolite } from '../../primitives/live-announcer.js';
import { FILE_UPLOAD_MORE, FILE_UPLOAD_TYPE, localize } from '../../internal/localized-strings.js';
import {
	createCommands,
	getLinkState,
	insertImage as insertImageCommand,
	removeLink as removeLinkCommand,
	setLink as setLinkCommand,
	type ComposerCommand,
	type ComposerCommandName,
	type ComposerLinkState,
	type InsertImageOptions,
	type SetLinkOptions
} from '../core/commands.js';
import {
	EXTERNAL_CHANGE,
	composerInputRules,
	composerKeymap,
	countCharacters,
	findUploadPlaceholder,
	isDocEmpty,
	leaveCodePlugin,
	maxLengthPlugin,
	placeholderPlugin,
	submitPlugin,
	uploadPlaceholderKey,
	uploadPlaceholderPlugin,
	type ComposerSubmitOn,
	hasImage,
	linkPastePlugin
} from '../core/plugins.js';
import { isDocBlank } from '../core/blank.js';
import { cleanPastedHTML, trimBlockNewlines } from '../core/clean-html.js';
import { watchEnd } from '../core/reveal.js';
import { readTableRows } from '../core/table-rows.js';
import { getDefaultComposerSchema, ownSchema } from '../core/schema.js';

/** One end of the selection of the browser, and its position in the document. */
type EarlyEnd = { node: Node; offset: number; pos?: number };
type EarlyInput = { doc: ProseMirrorNode | null; ends: EarlyEnd[] };

/** The node of `copy` at the place that `node` has in `root`. */
function sameNode(node: Node, root: Node, copy: Node): Node {
	if (node === root) return copy;
	const parent = node.parentNode as Node;
	return sameNode(parent, root, copy).childNodes[
		Array.from(parent.childNodes).indexOf(node as ChildNode)
	];
}

/** A document as JSON, in the format of ProseMirror: the value of the composer. */
export type ComposerValue = {
	type: string;
	content?: ComposerValue[];
	attrs?: Record<string, unknown>;
	marks?: { type: string; attrs?: Record<string, unknown> }[];
	text?: string;
};

/** Where an uploaded image goes: into the text, or into the list of attachments. */
export type ComposerAttachmentMode = 'inline' | 'attachments';

export type ComposerAttachmentStatus = 'uploading' | 'done' | 'error';

/** A file that the composer uploads, or uploaded. */
export type ComposerAttachment = {
	readonly id: string;
	readonly file: File;
	readonly name: string;
	readonly size: number;
	readonly type: string;
	readonly status: ComposerAttachmentStatus;
	/** The progress of the upload, from 0 to 1. */
	readonly progress: number;
	/** The URL that `upload` returned, when the status is `'done'`. */
	readonly url: string | null;
	/**
	 * A URL to show the file: a `blob:` URL of the image while it uploads, then `url`. The
	 * composer revokes the `blob:` URL when the upload ends, on remove and on destroy.
	 */
	readonly previewUrl: string | null;
	/** What `upload` threw, when the status is `'error'`. */
	readonly error: unknown;
	/** Whether the image goes into the text when the upload ends. */
	readonly inline: boolean;
};

export type ComposerUploadOptions = {
	/** Call it with the progress, from 0 to 1. */
	onProgress: (progress: number) => void;
	/** Aborted when the user removes the attachment or the composer is destroyed. */
	signal: AbortSignal;
};

/** Uploads a file and returns the URL of the uploaded file. */
export type ComposerUpload = (file: File, options: ComposerUploadOptions) => Promise<string>;

/** What `onSubmit` gets. */
export type ComposerSubmitDetail = {
	value: ComposerValue;
	/** The text of the message, with a line break between blocks. */
	text: string;
	isEmpty: boolean;
	/** The attachments. All of them are uploaded: a message with a running or failed upload is not sent. */
	attachments: ComposerAttachment[];
	/** Always `false`: a message with a running upload is not sent. */
	uploading: boolean;
};

/**
 * An editor plugin. The type is open, thus it also accepts a plugin that an application makes with
 * its own copy of `prosemirror-state`.
 */
export type ComposerPlugin = {
	readonly spec: object;
	readonly props: object;
	getState(state: never): unknown;
};

/** A file that the composer did not take. */
export type ComposerFileRejection = {
	readonly file: File;
	/** `'type'`: the file does not match `accept`. */
	readonly reason: 'type';
	/** The reason as text, in the locale of the page. It has the name of the file. */
	readonly message: string;
};

/** The names that a format announcement can have. */
export type ComposerFormatName = ComposerCommandName;

export type ComposerOptions = {
	schema?: Schema;
	value?: ComposerValue;
	defaultValue?: ComposerValue;
	placeholder?: string;
	disabled?: boolean;
	readonly?: boolean;
	maxLength?: number;
	submitOn?: ComposerSubmitOn;
	hasSendButton?: boolean;
	onSubmit?: (detail: ComposerSubmitDetail) => void;
	onValueChange?: (value: ComposerValue) => void;
	upload?: ComposerUpload;
	attachmentMode?: ComposerAttachmentMode;
	accept?: string;
	onReject?: (rejections: ComposerFileRejection[]) => void;
	locale?: string;
	onAttachmentsChange?: (attachments: ComposerAttachment[]) => void;
	plugins?: readonly ComposerPlugin[];
	formatAnnouncement?: (name: ComposerFormatName, active: boolean) => string | null;
};

const FORMAT_LABELS: Partial<Record<ComposerCommandName, string>> = {
	bold: 'Bold',
	italic: 'Italic',
	strike: 'Strikethrough',
	code: 'Code',
	bulletList: 'Bulleted list',
	orderedList: 'Numbered list',
	blockquote: 'Quote',
	codeBlock: 'Code block'
};

function defaultAnnouncement(name: ComposerFormatName, active: boolean): string | null {
	const label = FORMAT_LABELS[name];
	return label ? `${label} ${active ? 'on' : 'off'}` : null;
}

function parseAccept(accept: string | undefined): string[] {
	return (accept ?? '')
		.split(',')
		.map((token) => token.trim().toLowerCase())
		.filter(Boolean);
}

function fileMatches(file: File, tokens: string[]): boolean {
	if (tokens.length === 0) return true;
	const name = file.name.toLowerCase();
	const type = file.type.toLowerCase();
	return tokens.some((token) => {
		if (token.startsWith('.')) return name.endsWith(token);
		if (token.endsWith('/*')) return type.startsWith(token.slice(0, -1));
		return type === token;
	});
}

/** The files of a paste or a drop whose content also brings an image: those images go in. */
function broughtBy(slice: Slice | undefined) {
	return slice && hasImage(slice) ? (file: File) => file.type.startsWith('image/') : undefined;
}

/** The attributes of a node, without proxies: the value can be a `$state` proxy. */
function plainAttrs(attrs: Record<string, unknown> | undefined) {
	if (!attrs) return attrs;
	const copy: Record<string, unknown> = {};
	for (const name in attrs) {
		const value = attrs[name];
		copy[name] = typeof value === 'object' && value !== null ? $state.snapshot(value) : value;
	}
	return copy;
}

/**
 * Makes the node of a value. `schema.nodeFromJSON` keeps the objects that it reads in the
 * attributes, and a copy of the whole value before it takes longer than the rest of the mount.
 */
function nodeFromValue(schema: Schema, value: ComposerValue): ProseMirrorNode {
	const marks = value.marks?.map((mark) => {
		const type = schema.marks[mark.type];
		if (!type) throw new RangeError(`There is no mark type ${mark.type} in this schema`);
		return type.create(plainAttrs(mark.attrs));
	});
	if (value.type === 'text') {
		if (typeof value.text !== 'string') throw new RangeError('Invalid text node in JSON');
		return schema.text(value.text, marks);
	}
	const content = value.content?.map((child) => nodeFromValue(schema, child));
	return schema.nodeType(value.type).create(plainAttrs(value.attrs), content, marks);
}

/**
 * Makes the document `next`. It replaces only the range that changed: the rest keeps its nodes, and
 * the caret stays in it.
 */
function replaceChange(tr: Transaction, next: ProseMirrorNode) {
	const { doc } = tr;
	const start = doc.content.findDiffStart(next.content);
	const end = doc.content.findDiffEnd(next.content);
	if (start === null || !end) return;
	const overlap = Math.max(0, start - Math.min(end.a, end.b));
	tr.replace(start, end.a + overlap, next.slice(start, end.b + overlap));
	// A change of the blocks can have no such range.
	if (!tr.doc.eq(next)) tr.replaceWith(0, tr.doc.content.size, next.content);
}

let attachmentCount = 0;

/**
 * The state of a composer: the editor state, the commands, and the attachments. `Composer.Root`
 * makes it, every part reads it, and a custom control gets it with `getComposerContext()` or
 * through the `context` binding of the root.
 */
export class ComposerContext {
	readonly schema: Schema;
	readonly commands: Partial<Record<ComposerCommandName, ComposerCommand>>;
	readonly #options: () => ComposerOptions;

	#state: EditorState = $state.raw() as unknown as EditorState;
	#view: EditorView | null = $state.raw(null);
	#end: ReturnType<typeof watchEnd> | null = null;
	#attachments: ComposerAttachment[] = $state.raw([]);
	#focused = $state.raw(false);
	/** The last document that the parent gave. The value itself can change in place later. */
	#given: ProseMirrorNode | null;
	// Not state: nothing renders the abort controllers of the running uploads.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	readonly #controllers = new Map<string, AbortController>();
	#destroyed = false;

	constructor(options: () => ComposerOptions) {
		this.#options = options;
		const initial = options();
		this.schema = initial.schema ? ownSchema(initial.schema) : getDefaultComposerSchema();
		this.commands = createCommands(this.schema);
		const doc = this.#parse(initial.value ?? initial.defaultValue);
		this.#given = initial.value ? doc : null;
		this.#state = EditorState.create({
			schema: this.schema,
			doc: doc ?? undefined,
			plugins: this.#plugins(initial.plugins ?? [])
		});
	}

	#plugins(extra: readonly ComposerPlugin[]): Plugin[] {
		const options = this.#options;
		return [
			// The plugins of the consumer go first: a mention list must see Enter before submit.
			...(extra as readonly Plugin[]),
			submitPlugin({
				submitOn: () => options().submitOn ?? 'none',
				sendsOnScreen: () => options().hasSendButton === false,
				submit: () => {
					// Read first: `onSubmit` can change them.
					const sends = !!options().onSubmit && !this.disabled;
					this.submit();
					// An upload can stop the send. The key is still the send key, not a new block.
					return sends;
				}
			}),
			...composerKeymap(this.schema, { run: (name) => this.run(name, { announce: true }) }),
			composerInputRules(this.schema),
			history(),
			maxLengthPlugin({ maxLength: () => options().maxLength }),
			placeholderPlugin({ placeholder: () => options().placeholder }),
			uploadPlaceholderPlugin(),
			leaveCodePlugin(),
			linkPastePlugin()
		];
	}

	#parse(value: ComposerValue | undefined): ProseMirrorNode | null {
		if (!value) return null;
		try {
			const doc = nodeFromValue(this.schema, value);
			doc.check();
			return doc;
		} catch (error) {
			console.warn(
				'[Composer] The value does not fit the schema, and the composer ignores it.',
				error
			);
			return null;
		}
	}

	/** The editor state. It changes with each transaction. */
	get state(): EditorState {
		return this.#state;
	}

	/** The editor view, once `Composer.Content` has mounted on the client. */
	get view(): EditorView | null {
		return this.#view;
	}

	/**
	 * Whether the parent gives the same document as the last time, in another object. An object in
	 * the markup and the data of a server are new ones each time, and must not replace the text.
	 * @internal
	 */
	isGiven(value: ComposerValue | undefined): boolean {
		const doc = this.#parse(value);
		const same = !!doc && !!this.#given && doc.eq(this.#given);
		this.#given = doc;
		return same;
	}

	/** The value as JSON. */
	get value(): ComposerValue {
		return this.#state.doc.toJSON() as ComposerValue;
	}

	/** The text of the document, with a line break between blocks. */
	get text(): string {
		const { doc } = this.#state;
		return doc.textBetween(0, doc.content.size, '\n');
	}

	/** Whether there is nothing to send: no text but spaces, no mention or image, no attachment. */
	get isEmpty(): boolean {
		return this.#attachments.length === 0 && isDocBlank(this.#state.doc);
	}

	/** The number of characters, as `maxLength` counts them. */
	get characterCount(): number {
		return countCharacters(this.#state.doc);
	}

	get maxLength(): number | undefined {
		return this.#options().maxLength;
	}

	/** The characters left before `maxLength`, or `undefined` without a limit. */
	get remaining(): number | undefined {
		const max = this.maxLength;
		return max === undefined ? undefined : max - this.characterCount;
	}

	get disabled(): boolean {
		return !!this.#options().disabled;
	}

	get readonly(): boolean {
		return !!this.#options().readonly;
	}

	/** Whether the user can edit: not disabled and not read-only. */
	get editable(): boolean {
		return !this.disabled && !this.readonly;
	}

	/** Whether the composer takes files now: it has `upload` and it is editable. */
	get canUpload(): boolean {
		return !!this.#options().upload && this.editable;
	}

	get placeholder(): string | undefined {
		return this.#options().placeholder;
	}

	/** What the Enter key of an on-screen keyboard shows: it must agree with what the key does. */
	get enterKeyHint(): 'enter' | 'send' | undefined {
		const { submitOn, hasSendButton, onSubmit } = this.#options();
		if (submitOn !== 'enter') return undefined;
		return hasSendButton === false && onSubmit ? 'send' : 'enter';
	}

	get focused(): boolean {
		return this.#focused;
	}

	get attachments(): ComposerAttachment[] {
		return this.#attachments;
	}

	/** Whether an upload is running. */
	get uploading(): boolean {
		return this.#attachments.some((attachment) => attachment.status === 'uploading');
	}

	/** Whether an upload failed. `submit` waits for a retry or a remove. */
	get failed(): boolean {
		return this.#attachments.some((attachment) => attachment.status === 'error');
	}

	/** The link at the selection. Build a link editor with it, `setLink` and `removeLink`. */
	get link(): ComposerLinkState {
		return getLinkState(this.#state);
	}

	/** Applies a transaction: the way every change reaches the state. */
	dispatch = (tr: Transaction) => {
		if (this.#destroyed) return;
		const next = this.#state.apply(tr);
		if (next === this.#state) return;
		this.#state = next;
		this.#view?.updateState(next);
		if (tr.docChanged && tr.scrolledIntoView) this.#end?.reveal();
		if (tr.docChanged && !tr.getMeta(EXTERNAL_CHANGE)) {
			this.#options().onValueChange?.(next.doc.toJSON() as ComposerValue);
		}
	};

	/** Whether the command is on at the selection (a mark, a list, a quote). */
	isActive(name: ComposerCommandName): boolean {
		return this.commands[name]?.isActive?.(this.#state) ?? false;
	}

	/** Whether the command can run now. */
	can(name: ComposerCommandName): boolean {
		if (!this.editable) return false;
		const command = this.commands[name];
		return !!command && command.run(this.#state, undefined, this.#view ?? undefined);
	}

	/**
	 * Runs a built-in command. With `announce`, a format change is announced politely ("Bold on").
	 * Returns whether the command ran.
	 */
	run(name: ComposerCommandName, options: { announce?: boolean } = {}): boolean {
		if (!this.editable) return false;
		const command = this.commands[name];
		if (!command) return false;
		const ran = command.run(this.#state, this.dispatch, this.#view ?? undefined);
		if (ran && options.announce && command.isActive) {
			const format = this.#options().formatAnnouncement ?? defaultAnnouncement;
			const message = format(name, command.isActive(this.#state));
			if (message) announcePolite(message, this.#view?.dom.ownerDocument);
		}
		return ran;
	}

	/** Sets a link (see `setLink` in the README). Returns `false` for an unsafe URL. */
	setLink(href: string, options?: SetLinkOptions): boolean {
		if (!this.editable) return false;
		return setLinkCommand(href, options)(this.#state, this.dispatch);
	}

	/** Removes the link at the selection. */
	removeLink(): boolean {
		if (!this.editable) return false;
		return removeLinkCommand(this.#state, this.dispatch);
	}

	/** Inserts an image at the selection. Returns `false` for an unsafe `src`. */
	insertImage(options: InsertImageOptions): boolean {
		if (!this.editable) return false;
		return insertImageCommand(options)(this.#state, this.dispatch);
	}

	/** Inserts text at the selection, or in place of the range. */
	insertText(text: string, from?: number, to?: number): boolean {
		if (!this.editable) return false;
		const tr = this.#state.tr.insertText(text, from, to);
		this.dispatch(tr.scrollIntoView());
		return true;
	}

	/**
	 * Puts a node (as JSON) in place of the range, for example a mention chip in place of
	 * `@ada`. The selection goes after the node.
	 */
	replaceRange(from: number, to: number, content: ComposerValue | ComposerValue[]): boolean {
		if (!this.editable) return false;
		const nodes = (Array.isArray(content) ? content : [content]).map((json) =>
			this.schema.nodeFromJSON(json)
		);
		const tr = this.#state.tr.replaceWith(from, to, nodes);
		const end = tr.mapping.map(to);
		tr.setSelection(TextSelection.near(tr.doc.resolve(end)));
		this.dispatch(tr.scrollIntoView());
		return true;
	}

	/** The text of the current text block before the caret, up to `limit` characters. */
	textBeforeCaret(limit = 100): string {
		const head = this.#state.selection.$from;
		const start = Math.max(head.start(), head.pos - limit);
		return this.#state.doc.textBetween(start, head.pos, '\n', '\ufffc');
	}

	/** The screen rectangle of the caret, or `null` before the editor mounts. */
	caretRect(): { left: number; right: number; top: number; bottom: number } | null {
		const view = this.#view;
		if (!view) return null;
		return view.coordsAtPos(this.#state.selection.head);
	}

	/** Moves the focus to the editor. */
	focus() {
		this.#view?.focus();
	}

	/**
	 * Puts a new value in the editor, as an external change: it does not call `onValueChange`.
	 * A value with the same document changes nothing. The value can be a `$state` proxy.
	 */
	setValue(value: ComposerValue | undefined) {
		const doc = this.#parse(value) ?? (this.schema.topNodeType.createAndFill() as ProseMirrorNode);
		if (doc.eq(this.#state.doc)) return;
		const { tr } = this.#state;
		replaceChange(tr, doc);
		this.dispatch(tr.setMeta(EXTERNAL_CHANGE, true).setMeta('addToHistory', false));
	}

	/**
	 * Empties the editor and the attachments, for example after a send. The change is a user
	 * change: it calls `onValueChange`, and undo brings the text back.
	 */
	clear() {
		const empty = this.schema.topNodeType.createAndFill() as ProseMirrorNode;
		for (const attachment of this.#attachments) this.#release(attachment);
		this.#setAttachments([]);
		if (isDocEmpty(this.#state.doc)) return;
		const tr = this.#state.tr.replaceWith(0, this.#state.doc.content.size, empty.content);
		tr.setSelection(TextSelection.atStart(tr.doc));
		this.dispatch(tr);
	}

	/**
	 * Calls `onSubmit`. Returns `false` when there is no `onSubmit`, the composer is disabled, or
	 * an attachment is uploading or failed: a send would lose the file.
	 */
	submit(): boolean {
		const onSubmit = this.#options().onSubmit;
		if (!onSubmit || this.disabled || this.uploading || this.failed) return false;
		onSubmit({
			value: this.value,
			text: this.text,
			isEmpty: this.isEmpty,
			attachments: this.#attachments,
			uploading: this.uploading
		});
		return true;
	}

	setFocused(focused: boolean) {
		this.#focused = focused;
	}

	/**
	 * Reads what the user did in the server element before the editor mounted: the document with the
	 * text that the user typed, and the two ends of the selection with their positions in the
	 * document. The position is missing for an end that is outside of the element.
	 */
	#readEarlyInput(element: HTMLElement): EarlyInput {
		// A client render makes an empty element: only a server element has content here.
		if (!element.firstChild) return { doc: null, ends: [] };
		const { doc } = this.#state;
		// Spaces do not count: a hard break is a line break in the text and nothing in the DOM.
		const strip = (text: string) => text.replace(/\s+/g, '');
		const text = doc.textBetween(
			0,
			doc.content.size,
			'',
			(leaf) => leaf.type.spec.leafText?.(leaf) ?? ''
		);
		const typed = this.editable && strip(element.textContent ?? '') !== strip(text);
		const selection = element.ownerDocument.getSelection();
		const ends: EarlyInput['ends'] = [];
		if (selection?.anchorNode && selection.focusNode) {
			ends.push(
				{ node: selection.anchorNode, offset: selection.anchorOffset },
				{ node: selection.focusNode, offset: selection.focusOffset }
			);
		}
		const selected = ends.some(({ node }) => element.contains(node));
		if (!typed && !selected) return { doc: null, ends: [] };

		const copy = element.cloneNode(true) as HTMLElement;
		const points = ends.map(({ node, offset }) => ({
			node: element.contains(node) ? sameNode(node, element, copy) : node,
			offset
		}));
		// The caret helpers of the editor, and the `<br>` that a browser puts at the end of a
		// block to keep it open, are not content.
		for (const node of copy.querySelectorAll('.ProseMirror-separator, br')) {
			if (node.matches('.ProseMirror-trailingBreak, .ProseMirror-separator') || !node.nextSibling) {
				node.remove();
			}
		}
		for (const point of points) {
			const { node } = point;
			if (node.nodeType === 1) point.offset = Math.min(point.offset, node.childNodes.length);
		}
		const early = ProseMirrorDOMParser.fromSchema(this.schema).parse(copy, {
			preserveWhitespace: 'full',
			findPositions: points
		});
		// Without typed text, a position is good only when the two documents are the same.
		if (typed || early.eq(doc)) {
			points.forEach((point, index) => (ends[index].pos = (point as EarlyEnd).pos));
		}
		return { doc: typed ? early : null, ends };
	}

	/**
	 * Mounts the editor view on the element. Returns the function that destroys it.
	 *
	 * On the server element, the user can type and select before the editor mounts. The editor takes
	 * that text as a user change, and it keeps the selection and the focus.
	 */
	mount(element: HTMLElement): () => void {
		const active = element.ownerDocument.activeElement;
		const focused = !!active && element.contains(active);
		let { doc: early, ends } = this.#readEarlyInput(element);
		if (focused) {
			if (early) {
				// The editor renders the text again, and an input method composition that runs
				// would then write its text a second time. A blur ends the composition and keeps
				// its text; the focus comes back below.
				element.blur();
				({ doc: early, ends } = this.#readEarlyInput(element));
			}
			// A browser selection in the nodes that the editor replaces makes Chrome drop the
			// next composition. The editor puts the selection back when it takes the focus.
			const selection = element.ownerDocument.getSelection();
			if (selection?.anchorNode && element.contains(selection.anchorNode)) {
				selection.removeAllRanges();
			}
		}
		const view = new EditorView(
			{ mount: element },
			{
				state: this.#state,
				editable: () => this.editable,
				dispatchTransaction: this.dispatch,
				transformPastedHTML: cleanPastedHTML,
				transformPastedDOM: (dom, view) => {
					trimBlockNewlines(dom);
					readTableRows(dom, view.state.schema);
				},
				handlePaste: (view, event, slice) => {
					const files = [...(event.clipboardData?.files ?? [])];
					// A spreadsheet or a word processor adds a picture of the text: the text wins. The
					// HTML of a copied image has no text.
					const { content } = slice;
					const isText =
						!!event.clipboardData?.getData('text/html') &&
						!!content.textBetween(0, content.size, ' ').trim();
					if (files.length && !isText && this.#options().upload && this.editable) {
						// `true` also for files that are all left out, with nothing else to paste:
						// the editor would else ask a second time, and they would be told twice.
						return (
							this.#upload(files, undefined, broughtBy(slice)).length > 0 ||
							!event.clipboardData?.types.some((type) => type.startsWith('text/'))
						);
					}
					return false;
				},
				handleDrop: (view, event, slice, moved) => {
					const files = [...((event as DragEvent).dataTransfer?.files ?? [])];
					if (moved || !files.length || !this.#options().upload || !this.editable) return false;
					const at = view.posAtCoords({
						left: (event as DragEvent).clientX,
						top: (event as DragEvent).clientY
					});
					event.preventDefault();
					return this.#upload(files, at?.pos, broughtBy(slice)).length > 0;
				},
				handleDOMEvents: {
					focus: () => {
						this.#focused = true;
						return false;
					},
					// The editor adds this listener itself, and Chromium sends `blur` while Svelte
					// takes the focused editor out: without `untrack`, the write throws then.
					blur: () => {
						untrack(() => (this.#focused = false));
						return false;
					}
				}
			}
		);
		this.#view = view;
		const end = (this.#end = watchEnd(view));
		const selected = ends.some(({ pos }) => pos !== undefined);
		if (early || focused || selected) {
			const tr = this.#state.tr;
			if (early) replaceChange(tr, early);
			const [anchor, head] = ends.map(({ pos }) =>
				pos === undefined ? null : tr.doc.resolve(Math.min(pos, tr.doc.content.size))
			);
			this.dispatch(
				tr.setSelection(
					anchor && head ? TextSelection.between(anchor, head) : TextSelection.atEnd(tr.doc)
				)
			);
			if (focused) {
				// The element had the focus already: no focus event comes.
				this.#focused = true;
				view.focus();
			}
		}
		if (selected && !this.editable) {
			// Text that the user selects to copy it. In an editable element, a selection would also
			// take the focus.
			const [from, to] = ends.map((point) =>
				point.pos === undefined
					? point
					: view.domAtPos(Math.min(point.pos, view.state.doc.content.size))
			);
			if (from.node.isConnected && to.node.isConnected) {
				element.ownerDocument
					.getSelection()
					?.setBaseAndExtent(from.node, from.offset, to.node, to.offset);
			}
		}
		return () => {
			end.destroy();
			view.destroy();
			if (this.#view === view) this.#view = this.#end = null;
			this.#focused = false;
		};
	}

	/**
	 * Adds editor plugins after the start, before all other plugins, as the `plugins` prop
	 * does. A part such as `Composer.Mention` uses it. Returns the function that removes them.
	 */
	addPlugins(plugins: readonly ComposerPlugin[]): () => void {
		this.#reconfigure([...(plugins as Plugin[]), ...this.#state.plugins]);
		return () => {
			if (this.#destroyed) return;
			this.#reconfigure(this.#state.plugins.filter((plugin) => !plugins.includes(plugin)));
		};
	}

	#reconfigure(plugins: Plugin[]) {
		const next = this.#state.reconfigure({ plugins });
		this.#state = next;
		this.#view?.updateState(next);
	}

	/** Makes the view read `editable` and `placeholder` again after a change of the props. */
	refresh() {
		const view = this.#view;
		if (!view) return;
		view.setProps({ editable: () => this.editable });
	}

	#setAttachments(next: ComposerAttachment[]) {
		this.#attachments = next;
		this.#options().onAttachmentsChange?.(next);
	}

	#update(id: string, patch: Partial<ComposerAttachment>) {
		this.#setAttachments(
			this.#attachments.map((attachment) =>
				attachment.id === id ? { ...attachment, ...patch } : attachment
			)
		);
	}

	#find(id: string): ComposerAttachment | undefined {
		return this.#attachments.find((attachment) => attachment.id === id);
	}

	/** Stops the upload of the attachment, and revokes its `blob:` URL. */
	#release(attachment: ComposerAttachment) {
		this.#controllers.get(attachment.id)?.abort();
		this.#controllers.delete(attachment.id);
		if (attachment.previewUrl?.startsWith('blob:')) URL.revokeObjectURL(attachment.previewUrl);
		this.#removePlaceholder(attachment.id);
	}

	#removePlaceholder(id: string) {
		if (findUploadPlaceholder(this.#state, id) === null) return;
		this.dispatch(
			this.#state.tr.setMeta(uploadPlaceholderKey, { remove: id }).setMeta('addToHistory', false)
		);
	}

	/**
	 * Uploads files with `upload`, as from a paste, a drop or a file picker. The files that do
	 * not match `accept` are left out, announced and given to `onReject`. Returns the new
	 * attachments.
	 */
	uploadFiles(files: Iterable<File>, at?: number): ComposerAttachment[] {
		return this.#upload(files, at);
	}

	/**
	 * `uploadFiles`, for a paste or a drop. When it takes no file, the content of the paste goes in,
	 * and `goesIn` tells the files that are in that content: they are not refused.
	 */
	#upload(
		files: Iterable<File>,
		at?: number,
		goesIn?: (file: File) => boolean
	): ComposerAttachment[] {
		const options = this.#options();
		if (!options.upload || !this.editable) return [];
		const tokens = parseAccept(options.accept ?? 'image/*');
		const inlineMode = (options.attachmentMode ?? 'attachments') === 'inline';
		const added: ComposerAttachment[] = [];
		const rejected: File[] = [];
		for (const file of files) {
			if (!fileMatches(file, tokens)) {
				rejected.push(file);
				continue;
			}
			const image = file.type.startsWith('image/');
			const attachment: ComposerAttachment = {
				id: `composer-attachment-${++attachmentCount}`,
				file,
				name: file.name,
				size: file.size,
				type: file.type,
				status: 'uploading',
				progress: 0,
				url: null,
				previewUrl: image ? URL.createObjectURL(file) : null,
				error: null,
				inline: inlineMode && image && !!this.schema.nodes.image
			};
			added.push(attachment);
		}
		const refused = goesIn && !added.length ? rejected.filter((file) => !goesIn(file)) : rejected;
		if (refused.length) this.#reject(refused);
		if (!added.length) return [];
		this.#setAttachments([...this.#attachments, ...added]);
		for (const attachment of added) {
			if (attachment.inline) this.#placeWidget(attachment, at);
			this.#start(attachment);
		}
		tick().then(() => this.#end?.reveal());
		return added;
	}

	/** Tells which files the composer did not take: aloud, and to `onReject`. */
	#reject(files: File[]) {
		const { locale, onReject } = this.#options();
		const rejections = files.map((file): ComposerFileRejection => ({
			file,
			reason: 'type',
			message: localize(locale, FILE_UPLOAD_TYPE, { name: file.name })
		}));
		// A long list of names says less than a short one and a count.
		const spoken = rejections.slice(0, 3).map(({ message }) => message);
		const more = rejections.length - spoken.length;
		if (more) spoken.push(localize(locale, FILE_UPLOAD_MORE, { count: more }));
		announcePolite(spoken.join('. '), this.#view?.dom.ownerDocument);
		onReject?.(rejections);
	}

	#placeWidget(attachment: ComposerAttachment, at?: number) {
		const pos = Math.min(at ?? this.#state.selection.from, this.#state.doc.content.size);
		this.dispatch(
			this.#state.tr
				.setMeta(uploadPlaceholderKey, {
					add: { id: attachment.id, pos, preview: attachment.previewUrl }
				})
				.setMeta('addToHistory', false)
		);
	}

	#start(attachment: ComposerAttachment) {
		const upload = this.#options().upload;
		if (!upload) return;
		const controller = new AbortController();
		this.#controllers.set(attachment.id, controller);
		const { signal } = controller;
		const live = () => !signal.aborted && !this.#destroyed && !!this.#find(attachment.id);
		Promise.resolve()
			.then(() =>
				upload(attachment.file, {
					signal,
					onProgress: (progress) => {
						if (!live()) return;
						const value = Math.min(1, Math.max(0, Number(progress) || 0));
						this.#update(attachment.id, { progress: value });
					}
				})
			)
			.then(
				(url) => {
					if (!live()) return;
					this.#controllers.delete(attachment.id);
					this.#finish(attachment.id, url);
				},
				(error) => {
					if (!live()) return;
					this.#controllers.delete(attachment.id);
					this.#removePlaceholder(attachment.id);
					this.#update(attachment.id, { status: 'error', error });
				}
			);
	}

	#finish(id: string, url: string) {
		const attachment = this.#find(id);
		if (!attachment) return;
		const blob = attachment.previewUrl?.startsWith('blob:') ? attachment.previewUrl : null;
		if (attachment.inline) {
			const pos = findUploadPlaceholder(this.#state, id) ?? this.#state.selection.from;
			let inserted = false;
			insertImageCommand({ src: url }, pos)(this.#state, (tr) => {
				inserted = true;
				this.dispatch(tr.setMeta(uploadPlaceholderKey, { remove: id }));
			});
			if (blob) URL.revokeObjectURL(blob);
			if (inserted) {
				this.#setAttachments(this.#attachments.filter((item) => item.id !== id));
				return;
			}
			// The image has no place in the text (the URL is unsafe, say): it stays an attachment.
			this.#removePlaceholder(id);
			this.#update(id, { status: 'done', progress: 1, url, previewUrl: url, inline: false });
			return;
		}
		if (blob) URL.revokeObjectURL(blob);
		this.#update(id, { status: 'done', progress: 1, url, previewUrl: url });
	}

	/** Removes an attachment: it stops its upload and revokes its `blob:` URL. */
	removeAttachment(id: string) {
		const attachment = this.#find(id);
		if (!attachment) return;
		this.#release(attachment);
		this.#setAttachments(this.#attachments.filter((item) => item.id !== id));
	}

	/** Uploads an attachment again after an error. */
	retryAttachment(id: string) {
		const attachment = this.#find(id);
		if (!attachment || attachment.status !== 'error' || !this.editable) return;
		this.#update(id, { status: 'uploading', progress: 0, error: null });
		const next = this.#find(id) as ComposerAttachment;
		if (next.inline) this.#placeWidget(next);
		this.#start(next);
	}

	/**
	 * Opens the file picker of the browser, and uploads the files that the user picks. Call it
	 * from a press: the browser opens the picker only in answer to the user.
	 */
	openFilePicker() {
		const options = this.#options();
		if (!options.upload || !this.editable || typeof document === 'undefined') return;
		const input = document.createElement('input');
		input.type = 'file';
		input.multiple = true;
		input.accept = options.accept ?? 'image/*';
		input.addEventListener('change', () => {
			if (input.files) this.uploadFiles([...input.files]);
		});
		input.click();
	}

	/** Stops the uploads, revokes the `blob:` URLs and destroys the view. */
	destroy() {
		for (const attachment of this.#attachments) {
			this.#controllers.get(attachment.id)?.abort();
			if (attachment.previewUrl?.startsWith('blob:')) URL.revokeObjectURL(attachment.previewUrl);
		}
		this.#controllers.clear();
		this.#destroyed = true;
	}
}

const COMPOSER_CONTEXT = Symbol('composer');

export function setComposerContext(context: ComposerContext): ComposerContext {
	return setContext(COMPOSER_CONTEXT, context);
}

/** The context of the nearest `Composer.Root`. Throws outside one. */
export function getComposerContext(): ComposerContext {
	const context = getContext<ComposerContext | undefined>(COMPOSER_CONTEXT);
	if (!context) throw new Error('A Composer part must be inside <Composer.Root>.');
	return context;
}

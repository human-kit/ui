import {
	baseKeymap,
	chainCommands,
	createParagraphNear,
	exitCode,
	liftEmptyBlock,
	newlineInCode,
	setBlockType,
	splitBlock
} from '../../internal/editor/commands.js';
import {
	InputRule,
	inputRules,
	textblockTypeInputRule,
	undoInputRule,
	wrappingInputRule
} from '../../internal/editor/input-rules.js';
import { keymap } from '../../internal/editor/keymap.js';
import {
	Fragment,
	Slice,
	type MarkType,
	type Node as ProseMirrorNode,
	type Schema
} from '../../internal/editor/model/index.js';
import { splitListItem } from '../../internal/editor/lists.js';
import {
	Plugin,
	PluginKey,
	Selection,
	TextSelection,
	type Command,
	type EditorState
} from '../../internal/editor/state/index.js';
import { Decoration, DecorationSet, type EditorView } from '../../internal/editor/view/index.js';
import { ownHistoryEvent } from '../../internal/editor/history.js';
import { insertHardBreak, linkSelection, type ComposerCommandName } from './commands.js';
import { watchKeyboard } from './keyboard.js';

/** When a key press sends the message. `'none'` leaves Enter to the editor. */
export type ComposerSubmitOn = 'enter' | 'mod+enter' | 'none';

/** The meta key of a transaction that comes from a new `value`, not from the user. */
export const EXTERNAL_CHANGE = 'composerExternalChange';

/**
 * The number of characters of a document, as in a plain-text field: the text, one character
 * for each hard break and each break between blocks, and the text of inline leaves such as a
 * mention. An image counts as nothing.
 */
export function countCharacters(doc: ProseMirrorNode): number {
	return doc.textBetween(0, doc.content.size, '\n').length;
}

/** Whether the document holds one empty paragraph and nothing else. */
export function isDocEmpty(doc: ProseMirrorNode): boolean {
	const first = doc.firstChild;
	return (
		doc.childCount === 1 &&
		!!first &&
		first.type === doc.type.schema.nodes.paragraph &&
		first.content.size === 0
	);
}

/**
 * A rule that turns `**text**` (and the like) into marked text as the closing delimiter is typed.
 * The pattern has two groups: the text before the opening delimiter (it can be empty), and the
 * text between the delimiters.
 */
function markInputRule(pattern: RegExp, type: MarkType, delimiter: number): InputRule {
	return new InputRule(pattern, (state, match, start, end) => {
		const [, prefix, text] = match;
		const from = start + prefix.length;
		const $from = state.doc.resolve(from);
		if (!$from.parent.type.allowsMarkType(type)) return null;
		const textStart = from + delimiter;
		const textEnd = textStart + text.length;
		// The text must be plain text in one block, and it must not be in code already.
		if (state.doc.textBetween(textStart, textEnd) !== text) return null;
		const code = state.schema.marks.code;
		if (code && state.doc.rangeHasMark(from, end, code)) return null;
		const tr = state.tr;
		// The closing delimiter, less its last character (which is typed and not inserted).
		tr.delete(textEnd, end);
		tr.delete(from, textStart);
		tr.addMark(from, from + text.length, type.create());
		tr.removeStoredMark(type);
		return tr;
	});
}

/** The Markdown shortcuts of the schema: a rule for each node and mark that the schema has. */
export function composerInputRules(schema: Schema): Plugin {
	const rules: InputRule[] = [];
	const { bold, italic, strike, code } = schema.marks;
	const { bulletList, orderedList, blockquote, codeBlock } = schema.nodes;
	if (bold) rules.push(markInputRule(/(^|[^*])\*\*([^*\s](?:[^*]*[^*\s])?)\*\*$/, bold, 2));
	if (italic) rules.push(markInputRule(/(^|[^*])\*([^*\s](?:[^*]*[^*\s])?)\*$/, italic, 1));
	if (strike) rules.push(markInputRule(/(^|[^~])~~([^~\s](?:[^~]*[^~\s])?)~~$/, strike, 2));
	if (code) rules.push(markInputRule(/(^|[^`])`([^`]+)`$/, code, 1));
	if (bulletList) rules.push(wrappingInputRule(/^\s*([-*])\s$/, bulletList));
	if (orderedList) {
		rules.push(
			wrappingInputRule(
				/^(\d+)\.\s$/,
				orderedList,
				(match) => ({ order: Number(match[1]) }),
				(match, node) => node.childCount + node.attrs.order === Number(match[1])
			)
		);
	}
	if (blockquote) rules.push(wrappingInputRule(/^\s*>\s$/, blockquote));
	if (codeBlock) {
		rules.push(textblockTypeInputRule(/^```$/, codeBlock));
	}
	return inputRules({ rules });
}

/**
 * A new line at the end of a code block that ends with two empty lines goes out of the block, to
 * a new paragraph. One empty line stays in the code. It is the way out for an on-screen keyboard,
 * which has no other key for it.
 */
const leaveCodeOnEmptyLines: Command = (state, dispatch) => {
	const { $from, empty } = state.selection;
	const { parent } = $from;
	if (!empty || !parent.type.spec.code || $from.parentOffset < parent.content.size) return false;
	if (!parent.textContent.endsWith('\n\n')) return false;
	const { paragraph } = state.schema.nodes;
	const index = $from.indexAfter(-1);
	if (!$from.node(-1).canReplaceWith(index, index, paragraph)) return false;
	if (dispatch) {
		const tr = state.tr.delete($from.pos - 2, $from.pos);
		const after = tr.mapping.map($from.after());
		tr.insert(after, paragraph.create());
		tr.setSelection(TextSelection.create(tr.doc, after + 1));
		dispatch(ownHistoryEvent(tr).scrollIntoView());
	}
	return true;
};

/**
 * The ways out of a code block for a phone, which no key map can give:
 * - An on-screen keyboard writes the new line itself (Chrome on Android gives the Enter of a code
 *   block to no handler), thus the two empty lines are read in `beforeinput`.
 * - A press below a code block that ends the document goes to a new paragraph after it.
 */
export function leaveCodePlugin(): Plugin {
	return new Plugin({
		key: new PluginKey('composerLeaveCode'),
		props: {
			handleDOMEvents: {
				beforeinput(view, event) {
					const { inputType } = event as InputEvent;
					if (inputType !== 'insertParagraph' && inputType !== 'insertLineBreak') return false;
					if (view.composing) return false;
					// Outside code there is nothing to do, and a flush there changes how the editor
					// reads a correction of a word. WebKit sends this event also for `execCommand`.
					if (!view.state.selection.$from.parent.type.spec.code) return false;
					view.domObserver.forceFlush();
					if (!leaveCodeOnEmptyLines(view.state, view.dispatch)) return false;
					event.preventDefault();
					// iOS: the editor would give the Enter of this key to the handlers again.
					view.input.lastIOSEnter = 0;
					return true;
				},
				click(view, event) {
					const { state, dom } = view;
					if (event.target !== dom || !view.editable) return false;
					let last = state.doc.lastChild;
					while (last && !last.isTextblock) last = last.lastChild;
					if (!last?.type.spec.code) return false;
					// A drag that ends below the block selects text, and it also gives a click. The
					// selection of the document says nothing in a shadow root: read the one of the editor.
					view.domObserver.forceFlush();
					if (!view.state.selection.empty) return false;
					if (event.clientY <= dom.lastElementChild!.getBoundingClientRect().bottom) return false;
					const end = state.doc.content.size;
					const tr = state.tr.insert(end, state.schema.nodes.paragraph.create());
					tr.setSelection(TextSelection.create(tr.doc, end + 1));
					view.dispatch(ownHistoryEvent(tr).scrollIntoView());
					view.focus();
					return true;
				}
			}
		}
	});
}

/** The URL of a slice that holds one link and nothing else, or `null`. */
function onlyLink(slice: Slice): string | null {
	let href: string | null = null;
	let other = false;
	slice.content.descendants((node) => {
		if (!node.isInline) return;
		const link = node.marks.find((mark) => mark.type.name === 'link');
		if (node.isText && !node.text!.trim() && !link) return;
		if (!node.isText || !link || (href !== null && link.attrs.href !== href)) other = true;
		else href = link.attrs.href;
	});
	return other ? null : href;
}

/** Whether the slice holds an image. */
export function hasImage(slice: Slice): boolean {
	let found = false;
	slice.content.descendants((node) => {
		if (node.type.name === 'image') found = true;
	});
	return found;
}

/**
 * A URL pasted over selected text links it. It is a plugin after the ones of the consumer, which
 * can take the paste first. A paste with a file or an image is a normal paste.
 */
export function linkPastePlugin(): Plugin {
	return new Plugin({
		key: new PluginKey('composerLinkPaste'),
		props: {
			handlePaste(view, event, slice) {
				if (event.clipboardData?.files.length || hasImage(slice)) return false;
				const text = onlyLink(slice) ?? event.clipboardData?.getData('text/plain') ?? '';
				return linkSelection(text)(view.state, view.dispatch);
			}
		}
	});
}

/** A new block at the selection: a new list item, a new line in code, or a new paragraph. */
export function newBlockCommand(schema: Schema): Command {
	const listItem = schema.nodes.listItem;
	const commands: Command[] = [leaveCodeOnEmptyLines, newlineInCode];
	if (listItem) commands.push(splitListItem(listItem));
	commands.push(createParagraphNear, liftEmptyBlock, splitBlock);
	return chainCommands(...commands);
}

const MAC =
	typeof navigator !== 'undefined' ? /Mac|iP(hone|[oa]d)/.test(navigator.platform) : false;

export type SubmitPluginOptions = {
	submitOn: () => ComposerSubmitOn;
	/** Whether the Enter key of an on-screen keyboard also sends, with `submitOn: 'enter'`. */
	sendsOnScreen?: () => boolean;
	/**
	 * The user pressed the send key. Returns `false` when the key does not send here, and then it
	 * goes to the editor. A send that must wait returns `true`: the key must not change the text.
	 */
	submit: () => boolean;
};

/**
 * The Enter key. With `submitOn: 'enter'`, Enter sends and Shift+Enter starts a new block. With
 * `'mod+enter'`, Mod+Enter sends, Enter starts a new block and Shift+Enter adds a line break.
 *
 * An on-screen keyboard has no usable Shift+Enter, so its Enter starts a new block in place of
 * the send, unless `sendsOnScreen` says that the user has no other way to send.
 *
 * It reads the event, not a key map, to see the composition of an input method: an Enter that
 * ends a composition must never send. The editor also gives a key event to this handler when a
 * virtual keyboard inserts a new paragraph, or on iOS a moment after the key press. That event
 * has only the key: the last real events tell the rest.
 */
export function submitPlugin(options: SubmitPluginOptions): Plugin {
	const keyboard = watchKeyboard();
	return new Plugin({
		key: new PluginKey('composerSubmit'),
		view: () => ({ destroy: keyboard.listen() }),
		props: {
			handleDOMEvents: {
				// The Enter that ends a composition belongs to the input method: the editor leaves it
				// alone (no new block, no send), and the browser commits the composition.
				keydown: (_view, event) => {
					keyboard.see(event);
					return event.key === 'Enter' && (event.isComposing || event.keyCode === 229);
				},
				keyup: (_view, event) => {
					keyboard.see(event);
				},
				// iOS adds the line of an Enter itself, and only then does the editor give the key to
				// the handlers. An Enter that sends adds no line: the plugins after this one must not
				// read it as one. Android adds a line in code and sends nothing from there.
				beforeinput: (view, event) =>
					(event as InputEvent).inputType === 'insertParagraph' &&
					!!view.input.lastIOSEnter &&
					options.submitOn() === 'enter' &&
					(keyboard.isOnScreen() ? !!options.sendsOnScreen?.() : !keyboard.isShift())
			},
			handleKeyDown(view: EditorView, event: KeyboardEvent) {
				if (event.key !== 'Enter' && event.keyCode !== 13) return false;
				if (event.isComposing || view.composing) return false;
				const mode = options.submitOn();
				if (mode === 'none' || event.altKey) return false;
				const mod = MAC ? event.metaKey : event.ctrlKey;
				if (mode === 'enter') {
					// The Shift of an on-screen keyboard is on at each new sentence: it says nothing.
					const onScreen = keyboard.isOnScreen();
					const shift = !onScreen && (event.shiftKey || keyboard.isShift());
					if (!mod && (shift || (onScreen && !options.sendsOnScreen?.()))) {
						return newBlockCommand(view.state.schema)(view.state, view.dispatch, view);
					}
					if (shift) return false;
					return options.submit();
				}
				if (mod && !event.shiftKey) return options.submit();
				return false;
			}
		}
	});
}

export type KeymapOptions = {
	run: (name: ComposerCommandName) => boolean;
};

/**
 * ArrowDown on the last line of a code block with nothing after it: a new paragraph after the
 * block. Without it, no key goes out of a code block at the end of the document.
 */
const leaveCodeAtEnd: Command = (state, dispatch, view) => {
	const { selection } = state;
	const { $head } = selection;
	if (!selection.empty || !$head.parent.type.spec.code) return false;
	if ($head.parent.textContent.includes('\n', $head.parentOffset)) return false;
	if (Selection.findFrom(state.doc.resolve($head.after()), 1)) return false;
	// A long line can continue below the caret.
	if (view && !view.endOfTextblock('down')) return false;
	return exitCode(state, dispatch);
};

/** `Backspace` in a code block with nothing before it: no other key takes the block off. */
const leaveFirstCode: Command = (state, dispatch) => {
	const { $from, empty } = state.selection;
	if (!empty || !$from.parent.type.spec.code || $from.parentOffset) return false;
	if (Selection.findFrom(state.doc.resolve($from.before()), -1)) return false;
	return setBlockType(state.schema.nodes.paragraph)(
		state,
		dispatch && ((tr) => dispatch(ownHistoryEvent(tr)))
	);
};

/** The key bindings for the marks, the blocks and the history. */
export function composerKeymap(schema: Schema, options: KeymapOptions): Plugin[] {
	const run =
		(name: ComposerCommandName): Command =>
		() =>
			options.run(name);
	const keys: Record<string, Command> = {
		'Mod-z': run('undo'),
		'Shift-Mod-z': run('redo'),
		Backspace: chainCommands(undoInputRule, leaveFirstCode)
	};
	if (!MAC) keys['Mod-y'] = run('redo');
	if (schema.marks.bold) keys['Mod-b'] = run('bold');
	if (schema.marks.italic) keys['Mod-i'] = run('italic');
	if (schema.marks.code) keys['Mod-e'] = run('code');
	if (schema.marks.strike) keys['Mod-Shift-x'] = run('strike');
	if (schema.nodes.bulletList) keys['Mod-Shift-8'] = run('bulletList');
	if (schema.nodes.orderedList) keys['Mod-Shift-7'] = run('orderedList');
	if (schema.nodes.blockquote) keys['Mod-Shift-9'] = run('blockquote');
	const { listItem } = schema.nodes;
	keys['Enter'] = listItem
		? chainCommands(leaveCodeOnEmptyLines, splitListItem(listItem))
		: leaveCodeOnEmptyLines;
	if (listItem) {
		keys['Mod-['] = run('liftListItem');
		keys['Mod-]'] = run('sinkListItem');
	}
	if (schema.nodes.hardBreak) keys['Shift-Enter'] = insertHardBreak;
	if (schema.nodes.codeBlock) keys['ArrowDown'] = leaveCodeAtEnd;
	return [keymap(keys), keymap(baseKeymap)];
}

export type MaxLengthOptions = { maxLength: () => number | undefined };

/** Turns a slice into paragraphs of plain text, cut to `limit` characters. */
function truncateSlice(schema: Schema, slice: Slice, limit: number): Slice {
	const text = slice.content.textBetween(0, slice.content.size, '\n').slice(0, Math.max(0, limit));
	const lines = text.split('\n');
	const paragraphs = lines.map((line) =>
		schema.nodes.paragraph.create(null, line ? schema.text(line) : null)
	);
	return new Slice(Fragment.from(paragraphs), 1, 1);
}

/**
 * Keeps the document at `maxLength` characters or less. A change that makes the document longer
 * than the limit is refused; a paste is cut to the space that is left (as plain text, when it
 * must be cut). A document that is longer than the limit (from a new `value`) can still get
 * shorter.
 */
export function maxLengthPlugin(options: MaxLengthOptions): Plugin {
	return new Plugin({
		key: new PluginKey('composerMaxLength'),
		filterTransaction(tr, state) {
			const max = options.maxLength();
			if (max === undefined || !tr.docChanged || tr.getMeta(EXTERNAL_CHANGE)) return true;
			const next = countCharacters(tr.doc);
			return next <= max || next <= countCharacters(state.doc);
		},
		props: {
			transformPasted(slice, view) {
				const max = options.maxLength();
				if (max === undefined) return slice;
				const { state } = view;
				const { from, to } = state.selection;
				const selected = state.doc.textBetween(from, to, '\n').length;
				const room = max - (countCharacters(state.doc) - selected);
				const size = slice.content.textBetween(0, slice.content.size, '\n').length;
				if (size <= room) return slice;
				return truncateSlice(state.schema, slice, room);
			}
		}
	});
}

export type PlaceholderOptions = { placeholder: () => string | undefined };

/** Puts `data-placeholder` on the empty first paragraph of an empty document. */
export function placeholderPlugin(options: PlaceholderOptions): Plugin {
	return new Plugin({
		key: new PluginKey('composerPlaceholder'),
		props: {
			decorations(state: EditorState) {
				const text = options.placeholder();
				if (!text || !isDocEmpty(state.doc)) return null;
				const first = state.doc.firstChild as ProseMirrorNode;
				return DecorationSet.create(state.doc, [
					Decoration.node(0, first.nodeSize, { 'data-placeholder': text })
				]);
			}
		}
	});
}

type UploadMeta = { add?: { id: string; pos: number; preview: string | null }; remove?: string };

export const uploadPlaceholderKey = new PluginKey<DecorationSet>('composerUploadPlaceholder');

/**
 * Marks the place of each inline upload with a widget, so the image goes where it was pasted or
 * dropped even when the user types in the meantime.
 */
export function uploadPlaceholderPlugin(): Plugin<DecorationSet> {
	return new Plugin<DecorationSet>({
		key: uploadPlaceholderKey,
		state: {
			init: () => DecorationSet.empty,
			apply(tr, set) {
				set = set.map(tr.mapping, tr.doc);
				const meta = tr.getMeta(uploadPlaceholderKey) as UploadMeta | undefined;
				if (meta?.add) {
					const { id, preview } = meta.add;
					const widget = Decoration.widget(
						meta.add.pos,
						(view) => {
							const element = view.dom.ownerDocument.createElement('span');
							element.setAttribute('data-composer-upload-placeholder', '');
							element.setAttribute('data-id', id);
							element.setAttribute('aria-hidden', 'true');
							if (preview) {
								const image = view.dom.ownerDocument.createElement('img');
								image.src = preview;
								image.alt = '';
								element.append(image);
							}
							return element;
						},
						{ id, side: -1 }
					);
					set = set.add(tr.doc, [widget]);
				}
				if (meta?.remove) {
					set = set.remove(set.find(undefined, undefined, (spec) => spec.id === meta.remove));
				}
				return set;
			}
		},
		props: {
			decorations(state) {
				return uploadPlaceholderKey.getState(state);
			}
		}
	});
}

/** The position of the upload widget with `id`, or `null` when it is gone. */
export function findUploadPlaceholder(state: EditorState, id: string): number | null {
	const set = uploadPlaceholderKey.getState(state);
	const found = set?.find(undefined, undefined, (spec) => spec.id === id);
	return found && found.length ? found[0].from : null;
}

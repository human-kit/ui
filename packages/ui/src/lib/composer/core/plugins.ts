import {
	baseKeymap,
	chainCommands,
	createParagraphNear,
	liftEmptyBlock,
	newlineInCode,
	splitBlock
} from 'prosemirror-commands';
import {
	InputRule,
	inputRules,
	textblockTypeInputRule,
	undoInputRule,
	wrappingInputRule
} from 'prosemirror-inputrules';
import { keymap } from 'prosemirror-keymap';
import {
	Fragment,
	Slice,
	type MarkType,
	type Node as ProseMirrorNode,
	type Schema
} from 'prosemirror-model';
import { splitListItem } from 'prosemirror-schema-list';
import { Plugin, PluginKey, type Command, type EditorState } from 'prosemirror-state';
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view';
import { insertHardBreak, type ComposerCommandName } from './commands.js';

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

/** A new block at the selection: a new list item, a new line in code, or a new paragraph. */
export function newBlockCommand(schema: Schema): Command {
	const listItem = schema.nodes.listItem;
	const commands: Command[] = [newlineInCode];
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
 * Tells an on-screen keyboard from a real one, from the key events before Enter.
 *
 * `code` names the physical key, and an on-screen keyboard has none: its `code` is empty, also
 * while a real keyboard is connected. The pointer type cannot tell, because a tablet can have a
 * keyboard and a laptop a touch screen.
 *
 * On Android, the input method can take a real key and send it again with no `code` and no Shift.
 * Then only the `keyup` keeps its `code`, thus each letter says which keyboard the user types on.
 * Enter as the first key of a real keyboard has nothing before it and counts as on-screen, as do
 * the keys of a remote keyboard with no `code`. That Enter adds a line, which loses nothing.
 */
function watchKeyboard() {
	let real = false;
	let shift = false;
	// The key presses with no `code` since the last event with one.
	let loose = 0;
	return {
		see(event: KeyboardEvent) {
			if (event.code) {
				real = true;
				shift = event.shiftKey;
				loose = 0;
			} else if (event.type === 'keydown' && ++loose > 2) {
				// One Enter can give two of them.
				real = false;
			}
			return false;
		},
		isOnScreen: () => !real && navigator.maxTouchPoints > 0,
		isShift: () => real && shift
	};
}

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
		props: {
			handleDOMEvents: {
				// The Enter that ends a composition belongs to the input method: the editor leaves it
				// alone (no new block, no send), and the browser commits the composition.
				keydown: (_view, event) => {
					keyboard.see(event);
					return event.key === 'Enter' && (event.isComposing || event.keyCode === 229);
				},
				keyup: (_view, event) => keyboard.see(event)
			},
			handleKeyDown(view: EditorView, event: KeyboardEvent) {
				if (event.key !== 'Enter' && event.keyCode !== 13) return false;
				if (event.isComposing || view.composing) return false;
				const mode = options.submitOn();
				if (mode === 'none' || event.altKey) return false;
				const mod = MAC ? event.metaKey : event.ctrlKey;
				if (mode === 'enter') {
					// The Shift of an on-screen keyboard says nothing: it is on at each new sentence.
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

/** The key bindings for the marks, the blocks and the history. */
export function composerKeymap(schema: Schema, options: KeymapOptions): Plugin[] {
	const run =
		(name: ComposerCommandName): Command =>
		() =>
			options.run(name);
	const keys: Record<string, Command> = {
		'Mod-z': run('undo'),
		'Shift-Mod-z': run('redo'),
		Backspace: undoInputRule
	};
	if (!MAC) keys['Mod-y'] = run('redo');
	if (schema.marks.bold) keys['Mod-b'] = run('bold');
	if (schema.marks.italic) keys['Mod-i'] = run('italic');
	if (schema.marks.code) keys['Mod-e'] = run('code');
	if (schema.marks.strike) keys['Mod-Shift-x'] = run('strike');
	if (schema.nodes.bulletList) keys['Mod-Shift-8'] = run('bulletList');
	if (schema.nodes.orderedList) keys['Mod-Shift-7'] = run('orderedList');
	if (schema.nodes.blockquote) keys['Mod-Shift-9'] = run('blockquote');
	if (schema.nodes.listItem) {
		keys['Enter'] = splitListItem(schema.nodes.listItem);
		keys['Mod-['] = run('liftListItem');
		keys['Mod-]'] = run('sinkListItem');
	}
	if (schema.nodes.hardBreak) keys['Shift-Enter'] = insertHardBreak;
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

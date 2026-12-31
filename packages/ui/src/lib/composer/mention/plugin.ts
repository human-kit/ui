/**
 * The editor side of mentions in the composer: a host adapter for a mention controller, the
 * keys of the suggestions before the keys of the composer, chips that act as one character, and
 * the paste of the mention markup.
 */
import { untrack } from 'svelte';
import {
	DOMSerializer,
	Fragment,
	Slice,
	type Node as ProseMirrorNode,
	type NodeType,
	type ResolvedPos
} from '../../internal/editor/model/index.js';
import {
	Plugin,
	PluginKey,
	TextSelection,
	isTextSelection,
	type EditorState
} from '../../internal/editor/state/index.js';
import { ownHistoryEvent } from '../../internal/editor/history.js';
import type { EditorView, NodeViewConstructor } from '../../internal/editor/view/index.js';
import type { MentionHostAdapter } from '../../mention/core/controller.svelte.js';
import { parseMentions, type MentionToken } from '../../mention/core/markup.js';
import { watchKeyboard } from '../core/keyboard.js';

/** The part of a mention controller that the plugin uses. */
export type MentionPluginController = {
	readonly composing: boolean;
	connect(adapter: MentionHostAdapter): () => void;
	update(): void;
	handleKeydown(event: KeyboardEvent): boolean;
	compositionStart(): void;
	compositionEnd(): void;
	close(): void;
};

export type MentionPluginOptions = {
	controller: MentionPluginController;
	/**
	 * The name of the chip node in the schema.
	 * @default 'mention'
	 */
	nodeName?: string;
	/** The trigger strings. A paste reads the markup of these triggers only. */
	triggers: () => readonly string[];
	/**
	 * Turns pasted plain text with the markup (`@[Ana](user:42)`) into chips.
	 * @default () => true
	 */
	pasteMarkup?: () => boolean;
	/**
	 * Renders the content of a chip into its element, on the client. Returns the function that
	 * removes it. Without it, a chip holds its trigger and its label as text.
	 */
	renderChip?: (target: HTMLElement, token: MentionToken) => () => void;
};

export const mentionPluginKey = new PluginKey('composerMention');

/** The token that a chip node holds. */
export function mentionTokenOf(node: ProseMirrorNode): MentionToken {
	const { trigger, id, label, data } = node.attrs;
	return data === null || data === undefined
		? { trigger, id, label }
		: { trigger, id, label, data };
}

/** The text of the text block before the caret, from the start or from the last inline leaf. */
function textBeforeCaret(state: EditorState): string | null {
	const { selection } = state;
	if (!isTextSelection(selection) || !selection.empty) return null;
	const $head = selection.$head;
	const parent = $head.parent;
	if (!parent.isTextblock || parent.type.spec.code) return null;
	// No mention in inline code.
	if ($head.marks().some((mark) => mark.type.spec.code)) return null;
	const offset = $head.parentOffset;
	let text = '';
	parent.forEach((child, childOffset) => {
		if (childOffset >= offset) return;
		// A chip, an image or a line break ends the text: a mention never spans one.
		text = child.isText ? text + (child.text as string).slice(0, offset - childOffset) : '';
	});
	return text;
}

/** A chip node for the token, with the marks at the position. */
function chipNode(type: NodeType, token: MentionToken, $pos: ResolvedPos) {
	return type.create(
		{ trigger: token.trigger, id: token.id, label: token.label, data: token.data ?? null },
		null,
		$pos.marks().filter((mark) => type.allowsMarkType(mark.type))
	);
}

/** The adapter of the controller: the editor view seen as a mention host. */
function createAdapter(view: EditorView, type: NodeType): MentionHostAdapter {
	return {
		get element() {
			return view.dom;
		},
		getTextBeforeCaret: () => textBeforeCaret(view.state),
		getCaretRect(back) {
			const head = view.state.selection.head;
			try {
				const rect = view.coordsAtPos(Math.max(0, head - back));
				return new DOMRect(rect.left, rect.top, rect.right - rect.left, rect.bottom - rect.top);
			} catch {
				return null;
			}
		},
		insertToken({ length, token, suffix }) {
			const { state } = view;
			const to = state.selection.head;
			const from = Math.max(state.selection.$head.start(), to - length);
			const tr = state.tr.replaceWith(from, to, chipNode(type, token, state.doc.resolve(from)));
			let end = from + 1;
			if (suffix) {
				const $end = tr.doc.resolve(end);
				const next = tr.doc.textBetween(end, Math.min($end.end(), end + suffix.length));
				// A space that is already there is kept: the caret moves after it.
				if (next !== suffix) tr.insertText(suffix, end);
				end += suffix.length;
			}
			tr.setSelection(TextSelection.create(tr.doc, end));
			// Its own step of the undo: a chip that the user removes at once comes back as a chip.
			view.dispatch(ownHistoryEvent(tr).scrollIntoView());
		}
	};
}

/**
 * Backspace and Delete next to a chip remove the whole chip. The arrow keys move the caret over
 * a chip in one step in every browser.
 */
function handleChipKey(view: EditorView, event: KeyboardEvent, type: NodeType): boolean {
	if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return false;
	const { selection } = view.state;
	if (!isTextSelection(selection) || !selection.empty) return false;
	const $head = selection.$head;
	const back = event.key === 'Backspace' || event.key === 'ArrowLeft';
	if (!back && event.key !== 'Delete' && event.key !== 'ArrowRight') return false;
	const node = back ? $head.nodeBefore : $head.nodeAfter;
	if (!node || node.type !== type) return false;
	// In a right-to-left block, ArrowLeft moves forward: leave it to the browser.
	if (event.key.startsWith('Arrow') && getComputedStyle(view.dom).direction === 'rtl') return false;
	const from = back ? $head.pos - node.nodeSize : $head.pos;
	const to = from + node.nodeSize;
	if (event.key === 'Backspace' || event.key === 'Delete') {
		view.dispatch(view.state.tr.delete(from, to).scrollIntoView());
	} else {
		const tr = view.state.tr.setSelection(TextSelection.create(view.state.doc, back ? from : to));
		view.dispatch(tr.scrollIntoView());
	}
	return true;
}

/** Reads pasted text with the markup into paragraphs with chips. Null when there is no token. */
function parsePastedText(
	text: string,
	$context: ResolvedPos,
	type: NodeType,
	triggers: readonly string[]
): Slice | null {
	if ($context.parent.type.spec.code || !text.includes('[')) return null;
	const schema = type.schema;
	const marks = $context.marks();
	let found = false;
	const paragraphs = text.split(/(?:\r\n?|\n)+/).map((line) => {
		const inline: ProseMirrorNode[] = [];
		for (const segment of parseMentions(line, { triggers })) {
			if (typeof segment === 'string') {
				inline.push(schema.text(segment, marks));
			} else {
				found = true;
				inline.push(chipNode(type, segment, $context));
			}
		}
		return schema.nodes.paragraph.create(null, inline);
	});
	return found ? Slice.maxOpen(Fragment.from(paragraphs)) : null;
}

/**
 * Makes the plugin that connects a mention controller to the editor. `Composer.Mention` makes it
 * for you. Give it to `Composer.Root` through `plugins` only for a custom setup.
 */
export function createMentionPlugin(options: MentionPluginOptions): Plugin {
	const { controller } = options;
	const nodeName = options.nodeName ?? 'mention';
	let type: NodeType | null = null;
	const typeOf = (state: EditorState): NodeType => {
		if (type?.schema === state.schema) return type;
		const found = state.schema.nodes[nodeName];
		if (!found) throw new Error(`The schema of the composer has no "${nodeName}" node.`);
		return (type = found);
	};

	const nodeViews: Record<string, NodeViewConstructor> = {};
	const renderChip = options.renderChip;
	if (renderChip) {
		nodeViews[nodeName] = (node, view) => {
			const spec = node.type.spec.toDOM?.(node);
			const rendered = spec ? DOMSerializer.renderSpec(view.dom.ownerDocument, spec) : null;
			const dom = (rendered?.dom ?? view.dom.ownerDocument.createElement('span')) as HTMLElement;
			dom.textContent = '';
			dom.contentEditable = 'false';
			const remove = renderChip(dom, mentionTokenOf(node));
			return {
				dom,
				// The chip is not editable, and its content is the app's: the editor leaves it alone.
				ignoreMutation: () => true,
				stopEvent: () => false,
				destroy: remove
			};
		};
	}

	const keyboard = watchKeyboard();

	return new Plugin({
		key: mentionPluginKey,
		view(view) {
			const disconnect = controller.connect(createAdapter(view, typeOf(view.state)));
			const unlisten = keyboard.listen();
			return {
				update(view, previous) {
					if (view.composing || controller.composing) return;
					if (view.state.doc.eq(previous.doc) && view.state.selection.eq(previous.selection)) {
						return;
					}
					// A change from code (a new value, say) opens nothing while the user is elsewhere.
					if (view.hasFocus()) controller.update();
					else controller.close();
				},
				destroy: () => {
					unlisten();
					disconnect();
				}
			};
		},
		props: {
			// The list takes its keys before the composer: Enter picks an option, not a send.
			handleKeyDown(view, event) {
				// iOS gives the Enter to the editor after the press, with no Shift: ask the keyboard.
				// The Shift of an on-screen keyboard is on by itself, thus it does not count.
				const newLine = event.key === 'Enter' && keyboard.isShift() && !keyboard.isOnScreen();
				if (!newLine && controller.handleKeydown(event)) return true;
				return handleChipKey(view, event, typeOf(view.state));
			},
			handleDOMEvents: {
				keydown: (_view, event) => {
					keyboard.see(event);
					return false;
				},
				keyup: (_view, event) => {
					keyboard.see(event);
					return false;
				},
				compositionstart: () => {
					controller.compositionStart();
					return false;
				},
				compositionend: () => {
					controller.compositionEnd();
					return false;
				},
				focus: () => {
					// The selection is set after the focus event.
					queueMicrotask(() => controller.update());
					return false;
				},
				// `untrack`: the editor can get `blur` while Svelte takes it out of the page.
				blur: () => {
					untrack(() => controller.close());
					return false;
				}
			},
			clipboardTextParser(text, $context, _plain, view) {
				if (options.pasteMarkup && !options.pasteMarkup()) return null as unknown as Slice;
				const slice = parsePastedText(text, $context, typeOf(view.state), options.triggers());
				// Null lets the editor read the text in its own way.
				return slice as Slice;
			},
			nodeViews
		}
	});
}

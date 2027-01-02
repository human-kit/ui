/**
 * The host of a mention in a native `<input>` or `<textarea>`. In a native field a token is
 * plain text: this class keeps where the tokens are, moves them through each edit, and writes
 * the value with the markup. It also gives the controller its `MentionHostAdapter`.
 */

import { untrack } from 'svelte';
import type { MentionContext } from '../root/context.js';
import type { MentionHostAdapter } from './controller.svelte.js';
import {
	defaultMentionTokenText,
	mentionSegmentsToText,
	mentionTextToSegments,
	parseMentions,
	serializeMentions,
	type MentionRange,
	type MentionSegment,
	type MentionToken
} from './markup.js';
import { applyTextEdit, diffText } from './ranges.js';
import { MentionHistory, type MentionFieldState } from './history.js';
import { readMentionClipboard, writeMentionClipboard } from './clipboard.js';
import { caretRectInViewport, measureCaret, type CaretCoordinates } from './caret.js';

type TextField = HTMLInputElement | HTMLTextAreaElement;

/** What a field gets in `onValueChange`, next to the value. */
export type MentionValueDetails = {
	/** The plain text that the field shows. */
	text: string;
	/** Where the tokens are in that text. */
	ranges: MentionRange[];
	/** The value as segments: plain text and tokens. */
	segments: MentionSegment[];
};

export type MentionTextFieldOptions = {
	value: string | undefined;
	defaultValue: string | undefined;
	serialize: ((segments: MentionSegment[]) => string) | undefined;
	parse: ((value: string) => MentionSegment[]) | undefined;
	getTokenText: ((token: MentionToken) => string) | undefined;
	atomicDelete: boolean;
	/** Whether the field is a textarea. It does not change. */
	multiline: boolean;
	onValueChange: ((value: string, details: MentionValueDetails) => void) | undefined;
};

/**
 * Tokens that the next `input` brings, with `text` at `start`: a pick, or a paste or a drop of
 * mentions. The ranges are relative to `text`. The start of a drop is known only after it.
 */
type Pending = MentionFieldState & { start: number; inputType?: string };

export class MentionTextField implements MentionHostAdapter {
	text = $state.raw('');
	ranges = $state.raw<MentionRange[]>([]);
	element = $state.raw<TextField | null>(null);
	readonly multiline: boolean;

	#ctx: MentionContext;
	#options: () => MentionTextFieldOptions;
	#writeValue: (value: string) => void;
	/** The last value that this field wrote, to tell an outside change from its own echo. */
	#emitted: string | undefined;
	readonly #initial: string;
	#pending: Pending | null = null;
	/** The text that the last `input` of the element gave. Null after a value from outside. */
	#read: string | null = null;
	/** Where the delete of a late cut was: the caret is where the app put it, and says nothing. */
	#cutAt: number | null = null;
	#history = new MentionHistory();
	#caretCache: {
		value: string;
		offset: number;
		width: number;
		coordinates: CaretCoordinates;
	} | null = null;

	constructor(
		ctx: MentionContext,
		options: () => MentionTextFieldOptions,
		writeValue: (value: string) => void
	) {
		this.#ctx = ctx;
		this.#options = options;
		this.#writeValue = writeValue;
		this.multiline = untrack(() => options().multiline);
		this.#initial = untrack(() => {
			const { value, defaultValue } = options();
			return value ?? defaultValue ?? '';
		});
		this.#load(this.#initial);
	}

	get #controller() {
		return this.#ctx.controller;
	}

	#tokenText(token: MentionToken): string {
		return (this.#options().getTokenText ?? defaultMentionTokenText)(token);
	}

	#parse(value: string): MentionSegment[] {
		const parse = this.#options().parse;
		return parse ? parse(value) : parseMentions(value, { triggers: this.#ctx.triggerChars });
	}

	#serialize(segments: MentionSegment[]): string {
		const serialize = this.#options().serialize;
		return serialize
			? serialize(segments)
			: serializeMentions(segments, { triggers: this.#ctx.triggerChars });
	}

	#load(value: string) {
		const { text, ranges } = mentionSegmentsToText(this.#parse(value), (token) =>
			this.#tokenText(token)
		);
		// An undo can bring back the text that this value replaces.
		this.#history.record({ text, ranges });
		this.#read = null;
		this.text = text;
		this.ranges = ranges;
		this.#emitted = value;
	}

	/**
	 * The text for the binding of the element. A text that came from the element is there
	 * already, so the binding must not write it: what the app wrote after it, with no event, stays.
	 */
	get shownText(): string {
		const { element, text } = this;
		return element && text === this.#read ? element.value : text;
	}

	/** The serialized value of the current text. */
	get value(): string {
		return this.#serialize(mentionTextToSegments(this.text, this.ranges));
	}

	/** Takes a value from outside, unless it is the echo of the last change of the field. */
	syncValue(value: string | undefined) {
		if (value === undefined || value === this.#emitted) return;
		untrack(() => this.#load(value));
	}

	/** Goes back to the first value, and tells the owner. */
	reset() {
		const emitted = this.#emitted;
		this.#load(this.#initial);
		this.#emitted = emitted;
		this.#emit();
	}

	#emit() {
		const segments = mentionTextToSegments(this.text, this.ranges);
		const value = this.#serialize(segments);
		if (value === this.#emitted) return;
		this.#emitted = value;
		this.#writeValue(value);
		this.#options().onValueChange?.(value, {
			text: this.text,
			ranges: this.ranges,
			segments
		});
	}

	#editable(): TextField | null {
		const element = this.element;
		if (!element || element.disabled || element.readOnly) return null;
		return element;
	}

	// ---- MentionHostAdapter ----

	getTextBeforeCaret(): string | null {
		const element = this.#editable();
		if (!element) return null;
		const { selectionStart, selectionEnd } = element;
		if (selectionStart === null || selectionStart !== selectionEnd) return null;
		let from = 0;
		for (const range of this.ranges) {
			if (range.start < selectionStart && selectionStart < range.end) return null;
			if (range.end <= selectionStart && range.end > from) from = range.end;
		}
		return element.value.slice(from, selectionStart);
	}

	getCaretRect(back: number): DOMRect | null {
		const element = this.element;
		if (!element || element.selectionStart === null) return null;
		const offset = Math.max(0, element.selectionStart - back);
		const width = element.clientWidth;
		let cache = this.#caretCache;
		if (
			!cache ||
			cache.value !== element.value ||
			cache.offset !== offset ||
			cache.width !== width
		) {
			const coordinates = measureCaret(element, offset);
			if (!coordinates) return null;
			cache = { value: element.value, offset, width, coordinates };
			this.#caretCache = cache;
		}
		return caretRectInViewport(element, cache.coordinates);
	}

	insertToken({ length, token, suffix }: { length: number; token: MentionToken; suffix: string }) {
		const element = this.#editable();
		if (!element || element.selectionEnd === null) return;
		const caret = element.selectionEnd;
		const from = Math.max(0, caret - length);
		const text = this.#tokenText(token);
		// A space is already after the caret: the caret moves over it, and no second one goes in.
		// A line break is not a space here: the caret stays on the line of the token.
		const spaceAfter = suffix !== '' && /^[^\S\r\n]/.test(element.value.slice(caret, caret + 1));
		const insert = text + (spaceAfter ? '' : suffix);

		this.#pending = { start: from, text, ranges: [{ start: 0, end: text.length, token }] };
		if (element.ownerDocument.activeElement !== element) element.focus();
		element.setSelectionRange(from, caret);
		// `insertText` keeps the native undo stack, and fires `input` like typing does.
		let inserted = false;
		try {
			inserted = element.ownerDocument.execCommand('insertText', false, insert);
		} catch {
			inserted = false;
		}
		if (!inserted) {
			element.setRangeText(insert, from, caret, 'end');
			element.dispatchEvent(
				new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText', data: insert })
			);
		}
		// The handler of the field takes the pending token. When no handler heard the event, the
		// edit is read here.
		if (this.#pending) this.handleInput(new Event('input'));
		this.#pending = null;
		if (spaceAfter) {
			const after = from + insert.length + 1;
			element.setSelectionRange(after, after);
		}
		this.#controller.update();
	}

	// ---- Events of the field ----

	handleInput = (event: Event) => {
		const element = this.element;
		if (!element) return;
		const next = element.value;
		const { inputType } = event as InputEvent;
		const dropped = inputType === 'insertFromDrop';
		const collapsed = element.selectionStart === element.selectionEnd;
		// A browser selects the text of a drop: the edit ends where the selection ends.
		const caret =
			this.#cutAt ?? (collapsed || dropped ? (element.selectionEnd ?? undefined) : undefined);
		this.#cutAt = null;
		let ranges = this.ranges;
		const edit = diffText(this.text, next, caret);
		if (edit) ranges = applyTextEdit(ranges, edit);
		const pending = this.#pending;
		// A drag inside the field deletes the text first, and inserts it then.
		if (inputType !== 'deleteByDrag') this.#pending = null;
		if (pending && (!pending.inputType || pending.inputType === inputType)) {
			const { text } = pending;
			const start = !dropped
				? pending.start
				: collapsed
					? caret! - text.length
					: element.selectionStart!;
			// A field can cut a paste (`maxlength`) or change its line breaks: the mentions that
			// went in whole stay.
			const end = pending.inputType && caret !== undefined ? caret : start + text.length;
			const added = pending.ranges
				.map((range) => ({ ...range, start: range.start + start, end: range.end + start }))
				.filter(
					(range) =>
						range.end <= end &&
						next.slice(range.start, range.end) ===
							text.slice(range.start - start, range.end - start)
				);
			if (added.length) {
				ranges = [
					...ranges.filter((existing) => existing.end <= start),
					...added,
					...ranges.filter((existing) => existing.start >= end)
				];
			}
		}
		const after = { text: next, ranges };
		if (inputType === 'historyUndo' || inputType === 'historyRedo') {
			ranges = this.#history.travel(inputType === 'historyRedo', after);
		} else {
			this.#history.record(after);
		}
		this.#read = next;
		this.text = next;
		this.ranges = ranges;
		this.#emit();
		// The query of an IME composition is not read until the composition ends. A virtual
		// keyboard that sends no `keydown` still reaches this point, through `input`.
		if (!(event as InputEvent).isComposing) this.#controller.update();
	};

	handleBeforeInput = (event: InputEvent) => {
		if (!this.#options().atomicDelete || event.isComposing) return;
		const element = this.#editable();
		if (!element || element.selectionStart === null) return;
		if (element.selectionStart !== element.selectionEnd) return;
		const caret = element.selectionStart;
		const backward =
			event.inputType === 'deleteContentBackward' || event.inputType === 'deleteWordBackward';
		const forward =
			event.inputType === 'deleteContentForward' || event.inputType === 'deleteWordForward';
		if (!backward && !forward) return;
		const range = this.ranges.find((candidate) =>
			backward
				? candidate.start < caret && caret <= candidate.end
				: candidate.start <= caret && caret < candidate.end
		);
		if (!range) return;
		// The first press selects the whole token. The next one deletes the selection.
		event.preventDefault();
		element.setSelectionRange(range.start, range.end, backward ? 'backward' : 'forward');
		this.#controller.close();
	};

	/**
	 * `copy`, `cut`, `paste`, `dragstart` and `drop`. A handler of the app runs first, and can
	 * prevent ours.
	 */
	handleClipboard = (event: ClipboardEvent | DragEvent) => {
		// The listener is on the field, and a text field always has a selection.
		const start = this.element!.selectionStart!;
		const end = this.element!.selectionEnd!;
		const data = 'dataTransfer' in event ? event.dataTransfer : event.clipboardData;
		if (!data || event.defaultPrevented) return;
		if (event.type === 'paste' || event.type === 'drop') {
			const triggers = this.#ctx.triggerChars;
			const copied = readMentionClipboard(data, (token) =>
				triggers.includes(token.trigger) ? this.#tokenText(token) : null
			);
			const inputType = event.type === 'paste' ? 'insertFromPaste' : 'insertFromDrop';
			this.#pending = copied && { ...copied, start, inputType };
		} else if (writeMentionClipboard(data, this, start, end) && event.type !== 'dragstart') {
			event.preventDefault();
			const element = this.#editable();
			// The browser does not cut after a `preventDefault`: this delete keeps the native undo.
			if (event.type === 'cut' && element && !this.#deleteSelection(element)) {
				// Inside an `execCommand('cut')` of the app, it can run only after that command.
				const { value } = element;
				queueMicrotask(() => this.#deleteLate(element, value, start, end));
			}
		}
	};

	/** Deletes the selection of the focused field, as a step of its undo. */
	#deleteSelection(element: TextField): boolean {
		if (!element.ownerDocument.execCommand('delete')) return false;
		// The next edit would join the delete in one undo step, and a native cut is a step
		// of its own. A new direction of the caret closes the step.
		element.setSelectionRange(element.selectionStart, element.selectionStart, 'backward');
		return true;
	}

	/**
	 * The delete of a cut that the app ran itself. It comes after that command, and the app can
	 * have moved by then: it takes only the text of the cut, and leaves the focus and the
	 * selection where the app put them.
	 */
	#deleteLate(element: TextField, value: string, start: number, end: number) {
		// The app changed the text up to the end of the cut: the range says nothing now.
		if (element !== this.element || element.value.slice(0, end) !== value.slice(0, end)) return;
		const root = element.getRootNode() as Document | ShadowRoot;
		const focused = root.activeElement === element;
		const { selectionStart, selectionEnd, selectionDirection } = element;
		const { length } = element.value;
		if (focused) {
			element.setSelectionRange(start, end);
			this.#deleteSelection(element);
		}
		if (element.value.length === length) {
			// No focus, thus no `execCommand`: the text goes, with no step of the undo.
			// Only in a field with the focus: WebKit can give the focus to the field of a selection.
			if (focused) {
				element.setSelectionRange(selectionStart, selectionEnd, selectionDirection ?? 'none');
			}
			element.setRangeText('', start, end, 'preserve');
			this.#cutAt = start;
			element.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'deleteByCut' }));
			// When no handler heard the event, the edit is read here.
			if (this.#cutAt !== null) this.handleInput(new Event('input'));
			if (!focused) this.#controller.close();
		} else if (selectionStart !== start || selectionEnd !== end) {
			const move = (at: number) => at - Math.max(0, Math.min(at, end) - start);
			element.setSelectionRange(
				move(selectionStart!),
				move(selectionEnd!),
				selectionDirection ?? 'none'
			);
		}
	}

	handleKeydown = (event: KeyboardEvent) => {
		if (this.#controller.handleKeydown(event)) {
			event.preventDefault();
			if (event.key === 'Escape') event.stopPropagation();
		}
	};

	/** The caret moved, or can have moved. */
	handleCaretMove = () => {
		if (this.#controller.composing) return;
		this.#controller.update();
	};

	handleSelectionChange = () => {
		if (this.element && document.activeElement === this.element) this.handleCaretMove();
	};

	handleFocus = () => {
		document.addEventListener('selectionchange', this.handleSelectionChange);
		this.handleCaretMove();
	};

	handleBlur = () => {
		document.removeEventListener('selectionchange', this.handleSelectionChange);
		this.#controller.close();
	};

	handleCompositionStart = () => {
		this.#controller.compositionStart();
	};

	handleCompositionEnd = () => {
		this.#controller.compositionEnd();
	};

	handleScroll = () => {
		this.#controller.reposition();
	};

	destroy() {
		if (typeof document !== 'undefined') {
			document.removeEventListener('selectionchange', this.handleSelectionChange);
		}
	}
}

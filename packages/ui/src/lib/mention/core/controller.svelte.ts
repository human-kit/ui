/**
 * The part of a mention field that does not depend on the host: the trigger and the query at
 * the caret, the suggestions and their requests, the active option, and the keyboard.
 *
 * A host is the editable element: a native `<input>`, a `<textarea>`, or a rich text editor. It
 * connects a `MentionHostAdapter`, calls `update()` when its text or its caret moves, and gives
 * its `keydown` events to `handleKeydown()`. Everything else is here.
 */

import { untrack } from 'svelte';
import { useVirtualFocus } from '../../hooks/use-virtual-focus.svelte.js';
import { foldForSearch } from '../../primitives/text.js';
import { detectMentionTrigger, type MentionMatch, type MentionTriggerRules } from './trigger.js';
import type { MentionToken } from './markup.js';
import { isComposingKey } from '../../internal/composition.js';

/**
 * What a host gives the controller. The controller never reads the DOM of the host: all of it
 * goes through these functions.
 */
export type MentionHostAdapter = {
	/**
	 * The text before the caret, from the nearest boundary: the start of the field, of the
	 * paragraph, or the end of the last token. Give null when the selection is not collapsed or
	 * the caret is in a token: there is no mention then.
	 */
	getTextBeforeCaret(): string | null;
	/**
	 * The rect, in viewport coordinates, of the position `back` characters before the caret. `0`
	 * is the caret itself. The suggestions are positioned against it.
	 */
	getCaretRect(back: number): DOMRect | null;
	/**
	 * Replaces the `length` characters before the caret with the token, then puts `suffix` after
	 * it and the caret after both. The host decides what a token is: plain text in a native field,
	 * a node in a rich text editor.
	 */
	insertToken(request: { length: number; token: MentionToken; suffix: string }): void;
	/** The element that the caret is in. The suggestions follow the scroll of its ancestors. */
	readonly element: Element | null;
};

/** A source of suggestions for a query. It can give the items now, or later in a promise. */
export type MentionSource<T> = (
	query: string,
	context: { trigger: string; signal: AbortSignal }
) => readonly T[] | Promise<readonly T[]>;

/** One trigger, with its rules and its suggestions. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- each trigger has its own item type
export type MentionTrigger<T = any> = MentionTriggerRules & {
	/**
	 * The suggestions. An array is filtered on each query with `filter`. A function gets the query
	 * and gives the items, now or in a promise: the controller waits `debounce` milliseconds,
	 * ignores an answer that comes after a newer query, and aborts the signal of the older one.
	 */
	items?: readonly T[] | MentionSource<T>;
	/**
	 * Filters an array of `items`. The default keeps an item when its label holds the query, and
	 * ignores the letter case and the accents.
	 */
	filter?: (item: T, query: string) => boolean;
	/**
	 * Makes the token that a pick of the item inserts. The default reads `id`, then `label` or
	 * `name`, from the item.
	 */
	getToken?: (item: T, trigger: string) => MentionToken;
	/** The wait before a function of `items` gets a new query, in milliseconds. */
	debounce?: number;
};

/** The state of the suggestions. */
export type MentionStatus = 'idle' | 'loading' | 'ready' | 'error';

/** What `onSelect` gets. */
export type MentionSelectDetails<T = unknown> = {
	token: MentionToken;
	item: T;
	trigger: string;
	query: string;
};

export type MentionControllerOptions<T> = {
	/** A stable id, from which the ids of the listbox and of the options come. */
	instanceId: string;
	triggers: readonly MentionTrigger<T>[];
	/** The wait before a function source gets a new query, in milliseconds. */
	debounce: number;
	/** Puts a space after an inserted token. */
	insertSpace: boolean;
	/** Moves from the last option to the first, and back. */
	loop: boolean;
	/** Makes the first option active each time the suggestions change. */
	autoHighlight: boolean;
	/** `trigger` keeps the suggestions at the trigger; `caret` moves them with the caret. */
	anchor: 'trigger' | 'caret';
	disabled: boolean;
	onSelect?: (details: MentionSelectDetails<T>) => void;
	onOpenChange?: (open: boolean) => void;
	onQueryChange?: (match: { trigger: string; query: string } | null) => void;
};

function readField(item: unknown, fields: string[]): unknown {
	if (item === null || typeof item !== 'object') return undefined;
	const record = item as Record<string, unknown>;
	for (const field of fields) {
		if (record[field] !== undefined && record[field] !== null) return record[field];
	}
	return undefined;
}

/** The default token of an item: its `id` (or `value`), and its `label` (or `name`). */
export function defaultMentionToken(item: unknown, trigger: string): MentionToken {
	if (typeof item === 'string' || typeof item === 'number') {
		return { trigger, id: item, label: String(item) };
	}
	const id = readField(item, ['id', 'value', 'key']);
	const label = readField(item, ['label', 'name', 'textValue', 'title']);
	return {
		trigger,
		id: typeof id === 'number' ? id : String(id ?? label ?? ''),
		label: String(label ?? id ?? '')
	};
}

function defaultFilter(label: string, query: string) {
	return foldForSearch(label).includes(foldForSearch(query.trim()));
}

export class MentionController<T = unknown> {
	/** The trigger and the query at the caret, or null. */
	match = $state.raw<MentionMatch | null>(null);
	/** The suggestions for the current query. */
	items = $state.raw<readonly T[]>([]);
	status = $state.raw<MentionStatus>('idle');
	/** Bumped when the anchor of the suggestions moves, so that the popup positions again. */
	anchorVersion = $state.raw(0);
	/** True from `compositionstart` to `compositionend`. */
	composing = false;
	/** The ids of the disabled options. */
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- replaced as a whole, never changed
	disabledKeys = $state.raw<ReadonlySet<string>>(new Set());

	#options: () => MentionControllerOptions<T>;
	#adapter = $state.raw<MentionHostAdapter | null>(null);
	#nav;
	/** The text up to the trigger that Escape closed: the same mention stays closed. */
	#dismissed: string | null = null;
	#timer: ReturnType<typeof setTimeout> | undefined;
	#abort: AbortController | undefined;
	#request = 0;
	#searchedKey: string | null = null;
	/** The array of `items` of the last search, and its length. */
	#searched: readonly [unknown, number] = [null, 0];
	#wasOpen = false;
	/** The `Enter` that is down was pressed while the suggestions were on their way. */
	#keyWaited = false;
	#notifiedKey: string | null = null;

	constructor(options: () => MentionControllerOptions<T>) {
		this.#options = options;
		this.#nav = useVirtualFocus({
			instanceId: untrack(() => options().instanceId),
			orderedIds: () => this.enabledKeys
		});
	}

	get options() {
		return this.#options();
	}

	get adapter() {
		return this.#adapter;
	}

	/** True while a mention is at the caret: the suggestions show. */
	get open(): boolean {
		return this.match !== null && this.#adapter !== null;
	}

	/** The trigger config of the current mention. */
	get trigger(): MentionTrigger<T> | null {
		const match = this.match;
		if (!match) return null;
		return this.#options().triggers.find((trigger) => trigger.char === match.trigger) ?? null;
	}

	/** The ids of the suggestions, in order. */
	keys = $derived(this.items.map((item) => this.keyOf(item)));
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- made again on each change
	private indexes = $derived(new Map(this.keys.map((key, index) => [key, index])));

	/**
	 * The ids of the suggestions that the keyboard can reach. While the next ones load, there is
	 * none: those on screen are of an older query, and only a press picks one.
	 */
	enabledKeys = $derived(
		this.status === 'loading' ? [] : this.keys.filter((key) => !this.disabledKeys.has(key))
	);

	/** The id of the active option, or null. */
	get activeKey(): string | null {
		const id = this.#nav.focusedId;
		return id === null || this.status === 'loading' ? null : String(id);
	}

	get listboxId(): string {
		return `mention-listbox-${this.#options().instanceId}`;
	}

	/** The DOM id of the option of `key`. It uses the index: an id can hold any character. */
	optionId(key: string): string {
		return `mention-option-${this.#options().instanceId}-${this.indexes.get(key) ?? -1}`;
	}

	get activeOptionId(): string | undefined {
		const key = this.activeKey;
		return key === null ? undefined : this.optionId(key);
	}

	tokenOf(item: T): MentionToken {
		const char = this.match?.trigger ?? this.#options().triggers[0]?.char ?? '';
		const getToken = this.trigger?.getToken;
		return getToken ? getToken(item, char) : defaultMentionToken(item, char);
	}

	keyOf(item: T): string {
		return String(this.tokenOf(item).id);
	}

	setDisabled(key: string, disabled: boolean) {
		const has = this.disabledKeys.has(key);
		if (has === disabled) return;
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a new set replaces the old one
		const next = new Set(this.disabledKeys);
		if (disabled) next.add(key);
		else next.delete(key);
		this.disabledKeys = next;
		// The active option is now disabled: the keyboard cannot stay on it.
		if (disabled && this.activeKey === key) {
			this.#nav.setFocused(this.#options().autoHighlight ? (this.enabledKeys[0] ?? null) : null);
		}
	}

	/** Connects a host. Gives the function that disconnects it. */
	connect(adapter: MentionHostAdapter): () => void {
		this.#adapter = adapter;
		return () => {
			if (this.#adapter !== adapter) return;
			this.close();
			this.#adapter = null;
		};
	}

	/** Reads the caret of the host again. Call it after each change of the text or the caret. */
	update() {
		const adapter = this.#adapter;
		const options = this.#options();
		if (!adapter || this.composing || options.disabled) {
			if (options.disabled) this.close();
			return;
		}
		const text = adapter.getTextBeforeCaret();
		const match = text === null ? null : detectMentionTrigger(text, options.triggers);
		if (!match || text === null) {
			this.#dismissed = null;
			this.#setMatch(null);
			return;
		}
		const prefix = text.slice(0, match.start + match.trigger.length);
		if (this.#dismissed !== null) {
			if (this.#dismissed === prefix) {
				this.#setMatch(null);
				return;
			}
			this.#dismissed = null;
		}
		this.#setMatch(match);
	}

	#setMatch(match: MentionMatch | null) {
		const previous = this.match;
		const same =
			previous === match ||
			(previous !== null &&
				match !== null &&
				previous.trigger === match.trigger &&
				previous.query === match.query &&
				previous.start === match.start);
		if (!same) this.match = match;
		if (!match) {
			this.#cancel();
			this.#searchedKey = null;
			if (previous) {
				// The items stay: the popup shows them again while it plays its exit.
				this.status = 'idle';
				this.#nav.setFocused(null);
			}
			this.#notify();
			return;
		}
		// The position goes again on each change: a longer query can wrap the trigger to the next
		// line. The rect of the caret is cached by the host, thus this costs little.
		if (!same) this.anchorVersion += 1;
		const key = `${match.trigger}\u0000${match.query}`;
		if (key !== this.#searchedKey) {
			if (!previous || previous.trigger !== match.trigger) {
				this.items = [];
				this.#nav.setFocused(null);
			}
			this.#searchedKey = key;
			this.#search(match);
		}
		this.#notify();
	}

	#notify() {
		const match = this.match;
		const open = this.open;
		const options = this.#options();
		if (open !== this.#wasOpen) {
			this.#wasOpen = open;
			options.onOpenChange?.(open);
		}
		const notifiedKey = match ? `${match.trigger}\u0000${match.query}` : null;
		if (notifiedKey !== this.#notifiedKey) {
			this.#notifiedKey = notifiedKey;
			options.onQueryChange?.(match ? { trigger: match.trigger, query: match.query } : null);
		}
	}

	#cancel() {
		clearTimeout(this.#timer);
		this.#timer = undefined;
		this.#abort?.abort();
		this.#abort = undefined;
		this.#request += 1;
	}

	/** Searches again when the array of `items` changed while the suggestions show. */
	refresh() {
		const source = this.trigger?.items;
		if (!Array.isArray(source)) return;
		const { length } = source;
		const [searched, count] = this.#searched;
		if (source !== searched || length !== count) untrack(() => this.#search(this.match!));
	}

	#search(match: MentionMatch) {
		this.#cancel();
		const trigger = this.trigger;
		const source = trigger?.items;
		this.#searched = [source, source?.length ?? 0];
		if (!trigger || source === undefined) {
			this.#setItems([]);
			return;
		}
		if (typeof source !== 'function') {
			const filter = trigger.filter;
			const query = match.query;
			this.#setItems(
				query
					? source.filter((item) =>
							filter ? filter(item, query) : defaultFilter(this.tokenOf(item).label, query)
						)
					: source
			);
			return;
		}
		const request = this.#request;
		const abort = new AbortController();
		this.#abort = abort;
		const run = () => {
			this.#timer = undefined;
			let result: readonly T[] | Promise<readonly T[]>;
			try {
				result = source(match.query, { trigger: match.trigger, signal: abort.signal });
			} catch (error) {
				this.#fail(request, error);
				return;
			}
			if (Array.isArray(result)) {
				if (request === this.#request) this.#setItems(result);
				return;
			}
			this.status = 'loading';
			Promise.resolve(result).then(
				(items) => {
					// A newer query started: this answer is stale.
					if (request === this.#request) this.#setItems(items);
				},
				(error) => this.#fail(request, error)
			);
		};
		const wait = trigger.debounce ?? this.#options().debounce;
		// Not `loading` for an answer that comes at once: the active option stays.
		if (wait <= 0) return run();
		this.status = 'loading';
		this.#timer = setTimeout(run, wait);
	}

	#fail(request: number, error: unknown) {
		if (request !== this.#request) return;
		if (error instanceof DOMException && error.name === 'AbortError') return;
		this.items = [];
		this.status = 'error';
		this.#nav.setFocused(null);
	}

	#setItems(items: readonly T[]) {
		// Read before the status changes: after a load there is none, and the first one is active.
		const active = this.activeKey;
		this.items = items;
		this.status = 'ready';
		const keys = this.enabledKeys;
		if (active === null || !keys.includes(active)) {
			this.#nav.setFocused((this.#options().autoHighlight ? keys[0] : null) ?? null);
		}
	}

	setActive(key: string | null) {
		// A pointer on an old row must not choose it for the answer that comes.
		if (this.status !== 'loading') this.#nav.setFocused(key);
	}

	/** Moves the active option. Gives false when there is no option to move to. */
	move(direction: 'next' | 'previous' | 'first' | 'last'): boolean {
		const keys = this.enabledKeys;
		if (keys.length === 0) return false;
		const active = this.activeKey;
		const index = active === null ? -1 : keys.indexOf(active);
		const loop = this.#options().loop;
		if (direction === 'next') {
			if (index === keys.length - 1 && loop) this.#nav.first();
			else this.#nav.next();
		} else if (direction === 'previous') {
			if (index === 0 && loop) this.#nav.last();
			else this.#nav.previous();
		} else if (direction === 'first') {
			this.#nav.first();
		} else {
			this.#nav.last();
		}
		return true;
	}

	/**
	 * Handles a key of the host while the suggestions show. Gives true when it used the key: the
	 * host then stops its default action. Keys of an IME composition are never used.
	 */
	handleKeydown(event: KeyboardEvent): boolean {
		if (isComposingKey(event) || this.composing) return false;
		// Shift+Enter is a new line wherever the field can hold one. An input cannot: there the
		// browser submits the form, as for Enter.
		if (event.key === 'Enter' && event.shiftKey && !(event.target instanceof HTMLInputElement))
			return false;
		// A held Enter or Tab must not pick a suggestion that came after the press. A held Enter must
		// not reach the host either; a Tab does once the list is closed.
		if (event.key === 'Enter' || (event.key === 'Tab' && !event.shiftKey)) {
			if (!event.repeat) this.#keyWaited = this.open && this.status === 'loading';
			else if (this.#keyWaited && (event.key === 'Enter' || this.open)) return true;
		}
		if (!this.open || event.altKey || event.ctrlKey || event.metaKey) return false;
		// The arrows go to no old row, and the caret stays where the list is.
		if (this.status === 'loading' && this.items.length && /^(Arrow|Page)(Up|Down)$/.test(event.key))
			return true;
		switch (event.key) {
			case 'ArrowDown':
				return this.move('next');
			case 'ArrowUp':
				return this.move('previous');
			case 'PageDown':
				return this.move('last');
			case 'PageUp':
				return this.move('first');
			case 'Enter':
			case 'Tab': {
				if (event.shiftKey && event.key === 'Tab') return false;
				const key = this.activeKey;
				if (key !== null) return this.select(key);
				// The list is on its way: an Enter now would reach the host (a send, a new line), and a
				// Tab would leave the field with the query in it, before the user sees the options.
				return this.status === 'loading';
			}
			case 'Escape':
				this.dismiss();
				return true;
		}
		return false;
	}

	/** Inserts the token of the option of `key`. Gives false when there is no such option. */
	select(key: string): boolean {
		const adapter = this.#adapter;
		const match = this.match;
		if (!adapter || !match || this.disabledKeys.has(key)) return false;
		const item = this.items.find((candidate) => this.keyOf(candidate) === key);
		if (item === undefined) return false;
		const token = this.tokenOf(item);
		const options = this.#options();
		const query = match.query;
		this.close();
		adapter.insertToken({ length: match.length, token, suffix: options.insertSpace ? ' ' : '' });
		options.onSelect?.({ token, item, trigger: match.trigger, query });
		return true;
	}

	/** Closes the suggestions, and keeps them closed for this mention. */
	dismiss() {
		const adapter = this.#adapter;
		const match = this.match;
		if (adapter && match) {
			const text = adapter.getTextBeforeCaret();
			if (text !== null) this.#dismissed = text.slice(0, match.start + match.trigger.length);
		}
		this.#setMatch(null);
	}

	/** Closes the suggestions. A later change of the text or the caret can open them again. */
	close() {
		this.#setMatch(null);
	}

	compositionStart() {
		this.composing = true;
	}

	compositionEnd() {
		this.composing = false;
		this.update();
	}

	/** Tells the popup to position again, for example after a scroll of the host. */
	reposition() {
		if (this.match) this.anchorVersion += 1;
	}

	/** The rect that the suggestions are positioned against. */
	anchorRect(): DOMRect | null {
		const match = this.match;
		const adapter = this.#adapter;
		if (!match || !adapter) return null;
		return adapter.getCaretRect(this.#options().anchor === 'trigger' ? match.length : 0);
	}

	destroy() {
		this.#cancel();
	}
}

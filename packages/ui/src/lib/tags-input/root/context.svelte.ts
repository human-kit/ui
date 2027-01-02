import { getContext, setContext, untrack } from 'svelte';
import type { HTMLInputAttributes } from 'svelte/elements';
import {
	TAGS_INPUT_ADDED,
	TAGS_INPUT_ADDED_MANY,
	TAGS_INPUT_CHANGED,
	TAGS_INPUT_CLEARED,
	TAGS_INPUT_DUPLICATE,
	TAGS_INPUT_INVALID,
	TAGS_INPUT_MAX,
	TAGS_INPUT_NOT_ADDED,
	TAG_REMOVED,
	localize
} from '../../internal/localized-strings.js';
import { isComposingKey } from '../../internal/composition.js';
import { isRtl } from '../../internal/rtl.js';
import { isShortcut } from '../../internal/shortcut.js';
import { isArrowToTags, markAfterRemoval, markedTagAction } from '../../internal/tag-keys.js';
import type { FieldControl } from '../../primitives/field-context.js';
import { focusWithModality, getInteractionModality } from '../../primitives/input-modality.js';
import { announcePolite } from '../../primitives/live-announcer.js';

const KEY = Symbol('tags-input');

export type TagsInputRejectReason = 'duplicate' | 'max' | 'invalid';

export type TagsInputChangeReason = 'add' | 'edit' | 'remove' | 'clear' | 'reset';

export type TagsInputChangeDetails = {
	/** What caused the change. */
	reason: TagsInputChangeReason;
	/** The new tags. An edit has the new text here, and the old one in `removed`. */
	added: string[];
	/** The tags that went away. */
	removed: string[];
	/** All of the tags from before the change. To undo the change, write them back. */
	previous: string[];
};

/** The props for the text field of a different component, such as a `ComboBox.Input`. */
export type TagsInputFieldProps = Omit<
	HTMLInputAttributes,
	'class' | 'aria-label' | 'aria-labelledby' | 'aria-describedby'
> & {
	class?: string;
	'aria-label'?: string;
	'aria-labelledby'?: string;
	'aria-describedby'?: string;
};

/** A tag that the field did not accept, and why. */
export type TagsInputRejection = {
	/** The text that the field did not accept. */
	tag: string;
	reason: TagsInputRejectReason;
	/**
	 * The text for the user: the one of `validate`, or a default text in the language of
	 * `LocaleProvider`, or in English without it. After a paste, the `rejection` of the snippet also
	 * names the texts that did not go in.
	 */
	message: string;
};

/** A regular expression that a tag must match, or a function that returns `false` or a message. */
export type TagsInputValidate = RegExp | ((tag: string, tags: string[]) => boolean | string);

/** What `add` takes: one tag, some tags, or the selection of a `ComboBox` or an `Autocomplete`. */
export type TagsInputAddable = string | number | null | undefined | Iterable<string | number>;

export type TagsInputHelpers = {
	/** Adds tags with the same checks as the typed text. It returns true when it added each one. */
	add: (tags: TagsInputAddable) => boolean;
	/** Removes a tag. */
	remove: (tag: string) => void;
	/** Removes all of the tags and the typed text. */
	clear: () => void;
	/** The last tag that the field did not accept, until the text changes. */
	rejection: TagsInputRejection | null;
};

export type TagsInputItem = {
	/** The id of the element. It is unique, also when two tags have the same text. */
	id: string;
	value: string;
};

/** The current props of the root, behind getters. */
export type TagsInputOptions = {
	readonly inputId: string;
	/** The `Field` around the root, which names and describes the text field. */
	readonly field?: FieldControl;
	readonly locale: string | undefined;
	readonly tags: string[];
	readonly disabled: boolean;
	readonly readonly: boolean;
	readonly required: boolean;
	readonly invalid: boolean;
	readonly max: number | undefined;
	readonly allowDuplicates: boolean;
	readonly editable: boolean;
	readonly addOnBlur: boolean;
	readonly delimiters: string[];
	readonly validate: TagsInputValidate | undefined;
	readonly normalize: ((tag: string) => string) | undefined;
	/** The tags at the start, for a reset of the form. */
	readonly initialTags: string[];
	setTags: (tags: string[], details: TagsInputChangeDetails) => void;
	onReject: (rejection: TagsInputRejection) => void;
};

/**
 * How many times each tag is in the list. The parent can write the old tags back in `onChange`, and
 * only what is in the list is announced.
 */
function countTags(tags: string[]) {
	const counts: Record<string, number> = Object.create(null);
	for (const tag of tags) counts[tag] = (counts[tag] ?? 0) + 1;
	return (tag: string) => counts[tag] ?? 0;
}

export class TagsInputContext {
	readonly options: TagsInputOptions;
	/** The text of the field, which is not a tag yet. See `followField`. */
	text = $state('');
	rejection = $state.raw<TagsInputRejection | null>(null);
	focusWithin = $state(false);
	fieldFocused = $state(false);
	fieldFocusVisible = $state(false);
	/** The id of the tag that has an edit field. */
	editing = $state<string | null>(null);
	/** The text of the edit field. */
	draft = $state('');
	/** True while a `TagsInput.Input` is in the page. */
	hasField = $state(false);
	root: HTMLElement | null = null;
	#active = $state<number | null>(null);
	#writing = false;

	/** The items of the last list, and the ones that this component made for the next list. */
	#last: TagsInputItem[] = [];
	#next: TagsInputItem[] | null = null;
	#nextId = 0;

	/**
	 * The tags with an id each. A tag keeps its id when its text changes in an edit, and when a
	 * different tag with the same text goes away.
	 */
	readonly items: TagsInputItem[] = $derived.by(() => {
		const { tags } = this.options;
		const next = this.#next;
		this.#next = null;
		return (this.#last =
			next?.length === tags.length && next.every((item, index) => item.value === tags[index])
				? next
				: this.#reconcile(tags));
	});

	/** True after the first render: a tag that comes later has an enter motion. */
	isMounted = false;
	/** The tags that have an element, thus an exit motion to wait for. */
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- `#exits` tells when it changes.
	readonly #elements = new Set<string>();
	#exits = $state(0);
	#shown: TagsInputItem[] = [];
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- each change makes a new one.
	private readonly ids = $derived(new Set(this.items.map((item) => item.id)));

	/** The tags on the page: `items`, and the ones that go out, each in its old place. */
	readonly shown: TagsInputItem[] = $derived.by(() => {
		void this.#exits;
		const { items } = this;
		const leaves = (item: TagsInputItem) => this.isExiting(item.id) && this.#elements.has(item.id);
		if (!this.#shown.some(leaves)) return (this.#shown = items);
		const shown = [...items];
		let place = 0;
		for (const item of this.#shown) {
			if (leaves(item)) shown.splice(place++, 0, item);
			else {
				const index = shown.findIndex((other) => other.id === item.id);
				if (index >= 0) place = index + 1;
			}
		}
		return (this.#shown = shown);
	});

	/** The tag that is already in the list, after the field did not accept a second one. */
	readonly duplicate: string | null = $derived.by(() => {
		const { rejection } = this;
		if (rejection?.reason !== 'duplicate') return null;
		return this.items.find((item) => item.value === rejection.tag)?.id ?? null;
	});

	constructor(options: TagsInputOptions) {
		this.options = options;
	}

	/** The tag that the arrow keys are on. The DOM focus stays in the text field. */
	get active(): TagsInputItem | null {
		return this.#active === null ? null : (this.items[this.#active] ?? null);
	}

	get canEdit(): boolean {
		return !this.options.disabled && !this.options.readonly;
	}

	get isEmpty(): boolean {
		return this.options.tags.length === 0 && this.text === '';
	}

	/**
	 * The text field: the one of `TagsInput.Input`, or the one that its snippet makes. The root
	 * looks for it in the page, thus the input of a different component has no work to do.
	 */
	get field(): HTMLInputElement | null {
		return this.root?.querySelector<HTMLInputElement>('[data-tags-input-input]') ?? null;
	}

	/**
	 * Keeps `text` the same as the field, which gets this as an attachment with its props. A script
	 * that writes an input sends no `input` event: a list that closes with `Escape` does that, and
	 * the owner of the value of a list.
	 */
	followField = (field: HTMLInputElement) => {
		const own = Object.getOwnPropertyDescriptor(field, 'value');
		const native = own ?? Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value')!;
		const get = (): string => native.get!.call(field);
		// A list can write from an effect of Svelte, which must not get a dependency from this.
		const follow = () => untrack(() => (this.text = get()));
		Object.defineProperty(field, 'value', {
			configurable: true,
			get,
			set: (value: string) => {
				native.set!.call(field, value);
				follow();
			}
		});
		follow();
		return () => {
			if (own) Object.defineProperty(field, 'value', own);
			else delete (field as Partial<HTMLInputElement>).value;
		};
	};

	focusField() {
		const field = this.field;
		if (field && !this.options.disabled) focusWithModality(field, getInteractionModality());
	}

	#create(value: string): TagsInputItem {
		return { id: `${this.options.inputId}-tag-${this.#nextId++}`, value };
	}

	/** Gives the ids of the last list to a list from the outside. */
	#reconcile(tags: string[]): TagsInputItem[] {
		const last = [...this.#last];
		const items: TagsInputItem[] = new Array(tags.length);
		// The start and the end that did not change tell which one of two equal tags went away.
		let start = 0;
		while (last.length > 0 && start < tags.length && last[0].value === tags[start]) {
			items[start++] = last.shift()!;
		}
		let end = tags.length;
		while (last.length > 0 && end > start && last.at(-1)!.value === tags[end - 1]) {
			items[--end] = last.pop()!;
		}
		for (let index = start; index < end; index++) {
			const known = last.findIndex((item) => item.value === tags[index]);
			items[index] = known < 0 ? this.#create(tags[index]) : last.splice(known, 1)[0];
		}
		return items;
	}

	#write(items: TagsInputItem[], reason: TagsInputChangeReason) {
		const before = this.items;
		const without = (list: TagsInputItem[], other: TagsInputItem[]) => {
			// eslint-disable-next-line svelte/prefer-svelte-reactivity -- local to one call.
			const known = new Map(other.map(({ id, value }) => [id, value]));
			return list.filter(({ id, value }) => known.get(id) !== value).map(({ value }) => value);
		};
		this.#next = items;
		this.options.setTags(
			items.map((item) => item.value),
			{
				reason,
				added: without(items, before),
				removed: without(before, items),
				previous: before.map((item) => item.value)
			}
		);
	}

	isExiting(id: string): boolean {
		return !this.ids.has(id);
	}

	registerTag(id: string) {
		this.#elements.add(id);
		return () => {
			this.#elements.delete(id);
		};
	}

	/** The exit motion of a tag ended. */
	endExit(id: string) {
		this.#elements.delete(id);
		this.#exits++;
	}

	#indexOf(id: string | null): number {
		return this.items.findIndex((item) => item.id === id);
	}

	setActive(id: string | null) {
		const index = this.#indexOf(id);
		this.#active = index < 0 ? null : index;
	}

	/**
	 * Writes the text of the field and tells its owner with an `input` event. The owner can be a
	 * `ComboBox`, which has its own state for the text.
	 */
	setText(text: string) {
		this.text = text;
		const field = this.field;
		if (!field) return;
		field.value = text;
		this.#writing = true;
		field.dispatchEvent(new Event('input', { bubbles: true }));
		this.#writing = false;
	}

	#announce(message: string) {
		announcePolite(message, this.root?.ownerDocument);
	}

	/**
	 * Puts `parts` in the list from `at`, in place of `removed` tags. An edit is all or nothing:
	 * the tag stays as it was if a part of the new text is not correct. With `drops`, the parts that
	 * do not go in do not stay in a field, and the message names them.
	 */
	#insert(
		parts: string[],
		{ at = this.options.tags.length, removed = 0, drops = false } = {}
	): TagsInputRejection[] {
		const { max = Infinity, allowDuplicates, normalize, validate, locale } = this.options;
		const next = [...this.options.tags];
		const items = [...this.items];
		const [edited] = items.splice(at, removed);
		next.splice(at, removed);
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- local to one call.
		const known = new Set(next);
		const added: string[] = [];
		const rejections: TagsInputRejection[] = [];

		for (const part of parts) {
			const tag = normalize ? normalize(part) : part.trim();
			if (!tag) continue;

			let reason: TagsInputRejectReason | undefined;
			let message = '';
			if (!allowDuplicates && known.has(tag)) {
				reason = 'duplicate';
				message = localize(locale, TAGS_INPUT_DUPLICATE, { tag });
			} else if (next.length >= max) {
				reason = 'max';
				message = localize(locale, TAGS_INPUT_MAX, { max });
			} else if (validate) {
				// `search` reads no `lastIndex`, thus a `g` flag does not change the result.
				const result =
					validate instanceof RegExp ? tag.search(validate) >= 0 : validate(tag, [...next]);
				if (result !== true) {
					reason = 'invalid';
					message = result || localize(locale, TAGS_INPUT_INVALID, { tag });
				}
			}

			if (reason) {
				const rejection = { tag, reason, message };
				rejections.push(rejection);
				this.options.onReject(rejection);
			} else {
				const place = at + added.length;
				next.splice(place, 0, tag);
				// A tag stays the same one after an edit.
				const isEdit = edited && added.length === 0;
				items.splice(place, 0, isEdit ? { id: edited.id, value: tag } : this.#create(tag));
				known.add(tag);
				added.push(tag);
			}
		}

		// Also an edit that gives the same text back, for example after `normalize`, changes nothing.
		const isSame =
			removed > 0 && (rejections.length > 0 || (added.length === 1 && added[0] === edited.value));
		const messages: string[] = [];
		if (added.length > 0 && !isSame) {
			const before = countTags(this.options.tags);
			this.#write(items, removed > 0 ? 'edit' : 'add');
			const now = countTags(this.options.tags);
			const kept = added.filter((tag) => now(tag) > before(tag));
			if (kept.length > 1) {
				messages.push(localize(locale, TAGS_INPUT_ADDED_MANY, { count: kept.length }));
			} else if (kept.length === 1) {
				const [tag] = kept;
				messages.push(
					removed > 0
						? localize(locale, TAGS_INPUT_CHANGED, { from: edited.value, tag })
						: localize(locale, TAGS_INPUT_ADDED, { tag })
				);
			}
		}
		const marked = this.duplicate;
		const last = rejections.at(-1) ?? null;
		this.rejection = last && drops ? nameLost(last, rejections, locale) : last;
		if (marked !== null && marked === this.duplicate) this.#restartMark(marked);
		if (this.rejection) messages.push(this.rejection.message);
		if (messages.length > 0) this.#announce(messages.join('. '));
		return rejections;
	}

	/** The same tag is a duplicate again: CSS starts its animation only for a new attribute. */
	#restartMark(id: string) {
		const node = this.root?.ownerDocument.getElementById(id);
		if (!node) return;
		node.removeAttribute('data-duplicate');
		void node.offsetWidth;
		node.setAttribute('data-duplicate', 'true');
	}

	/** The parts of `text` between the delimiters. */
	#split(text: string, separators = this.options.delimiters): string[] {
		return separators.reduce(
			(parts, separator) => (separator ? parts.flatMap((part) => part.split(separator)) : parts),
			[text]
		);
	}

	/** Makes tags from the text of the field. A text that is not correct stays in the field. */
	#addText() {
		const rejections = this.#insert(this.#split(this.text));
		this.setText(rejections.map((rejection) => rejection.tag).join(' '));
	}

	add = (tags: TagsInputAddable): boolean => {
		if (tags === null || tags === undefined || !this.canEdit) return false;
		if (this.#insert((typeof tags === 'object' ? [...tags] : [tags]).map(String)).length > 0)
			return false;
		this.setText('');
		return true;
	};

	/** Removes a tag. With `stay`, the arrow keys continue from the tag that takes its place. */
	removeItem(id: string, stay = false) {
		const index = this.#indexOf(id);
		if (index < 0 || !this.canEdit) return;
		const { tags, locale } = this.options;
		const hadFocus = this.root?.contains(this.root.ownerDocument.activeElement);
		const before = countTags(tags);

		this.#write(
			this.items.filter((item) => item.id !== id),
			'remove'
		);
		this.#active = stay ? markAfterRemoval(index, tags.length) : null;
		this.rejection = null;
		const tag = tags[index];
		if (countTags(this.options.tags)(tag) < before(tag)) {
			this.#announce(localize(locale, TAG_REMOVED, { tag }));
		}
		// The remove button goes away with its tag, and it can have the focus.
		if (hadFocus) this.focusField();
	}

	remove = (tag: string) => {
		const item = this.items.find((other) => other.value === tag);
		if (item) this.removeItem(item.id);
	};

	clear = () => {
		if (!this.canEdit || this.isEmpty) return;
		if (this.options.tags.length > 0) {
			this.#write([], 'clear');
			if (this.options.tags.length === 0) {
				this.#announce(localize(this.options.locale, TAGS_INPUT_CLEARED));
			}
		}
		this.rejection = null;
		this.#active = null;
		this.setText('');
	};

	/** For a reset of the form. The browser empties the field, but it sends no `input` event. */
	reset = () => {
		const next = this.#reconcile(this.options.initialTags);
		// A reset is not a motion of one tag: the tags go at once, as a native field does.
		for (const { id } of this.items) {
			if (!next.some((item) => item.id === id)) this.#elements.delete(id);
		}
		this.#write(next, 'reset');
		this.rejection = null;
		this.editing = null;
		this.#active = null;
		this.setText('');
	};

	startEdit(id: string) {
		const item = this.items[this.#indexOf(id)];
		if (!item || !this.canEdit || !this.options.editable) return;
		this.draft = item.value;
		this.rejection = null;
		this.editing = id;
	}

	/** Ends the edit of a tag. It returns false when the new text is not correct. */
	commitEdit(): boolean {
		const index = this.#indexOf(this.editing);
		if (index >= 0 && this.canEdit) {
			const { id, value } = this.items[index];
			const parts = this.#split(this.draft);
			if (parts.every((part) => !part.trim())) {
				this.editing = null;
				this.removeItem(id, true);
				return true;
			}
			if (this.draft !== value && this.#insert(parts, { at: index, removed: 1 }).length > 0)
				return false;
		}
		this.editing = null;
		this.#active = index < 0 ? null : index;
		return true;
	}

	cancelEdit() {
		const id = this.editing;
		this.editing = null;
		this.rejection = null;
		this.setActive(id);
	}

	/*
	 * The handlers of the root. They run in the capture phase, before the ones of the field, thus
	 * the field can be the input of a `ComboBox`: a key that makes or removes a tag does not reach
	 * it, and it gets all of the others.
	 */

	#isField(event: Event): boolean {
		return (event.target as Element).hasAttribute('data-tags-input-input');
	}

	onKeydown = (event: KeyboardEvent) => {
		if (!this.#isField(event) || isComposingKey(event)) return;
		if (isShortcut(event)) return;

		const field = event.target as HTMLInputElement;
		const { items, active } = this;
		const { key } = event;
		const last = items.length - 1;

		if (active) {
			const action = markedTagAction(event, items.indexOf(active), items.length, isRtl(field));
			if (typeof action === 'number') this.#active = action;
			else if (action === 'remove') this.removeItem(active.id, true);
			else if (action === 'leave' || key === 'Escape') this.#active = null;
			else if (key === 'Enter' || key === 'F2') this.startEdit(active.id);
			else {
				// The key goes to the field, and the user continues there.
				if (key !== 'Shift') this.#active = null;
				return;
			}
		} else if (last >= 0 && isArrowToTags(event, field)) {
			this.#active = last;
		} else if (key === 'Backspace' && last >= 0 && field.value === '' && this.canEdit) {
			// A user who holds the key to empty the field does not want to lose the tags too.
			if (!event.repeat) this.removeItem(items[last].id);
		} else if (
			key === 'Enter' &&
			this.canEdit &&
			field.value.trim() !== '' &&
			// The field points at an option of its list: the key belongs to that option.
			!field.hasAttribute('aria-activedescendant')
		) {
			this.text = field.value;
			this.#addText();
		} else if (key !== 'Backspace' || !this.options.readonly) {
			// Some browsers go to the last page for `Backspace` in a read-only field.
			return;
		}
		event.preventDefault();
		event.stopPropagation();
	};

	/** The arrow keys leave a tag when the user presses a different place, such as the field. */
	onPointerDown = (event: PointerEvent) => {
		if (!(event.target as Element).closest('[data-tags-input-tag]')) this.#active = null;
	};

	onInput = (event: Event) => {
		if (this.#writing || !this.#isField(event)) return;
		const field = event.target as HTMLInputElement;
		this.#active = null;
		this.rejection = null;
		// The text before the last delimiter becomes tags. This is not a key handler, because the
		// keyboard of a phone sends no key for a delimiter.
		const parts = this.#split(field.value);
		if (parts.length > 1 && this.canEdit && !(event as InputEvent).isComposing) {
			const rest = parts.pop();
			const rejections = this.#insert(parts);
			field.value = [...rejections.map(({ tag }) => tag), rest].filter(Boolean).join(' ');
		}
		this.text = field.value;
	};

	// The last `input` event of a composition still says that it is composing.
	onCompositionend = (event: Event) => {
		if (!this.#isField(event)) return;
		const field = event.target as HTMLInputElement;
		if (this.#split(field.value).length > 1) {
			field.dispatchEvent(new Event('input', { bubbles: true }));
		}
	};

	onPaste = (event: ClipboardEvent) => {
		if (!this.#isField(event) || !this.canEdit) return;
		const pasted = event.clipboardData?.getData('text') ?? '';
		// An input removes the line breaks, thus a column of a table arrives as one word.
		const separators = [...this.options.delimiters, '\r\n', '\n', '\t'];
		if (this.#split(pasted, separators).length < 2) return;

		event.preventDefault();
		event.stopPropagation();
		const field = event.target as HTMLInputElement;
		const start = field.selectionStart ?? field.value.length;
		const end = field.selectionEnd ?? start;
		const text = field.value.slice(0, start) + pasted + field.value.slice(end);
		this.#insert(this.#split(text, separators), { drops: true });
		this.setText('');
	};

	onBlur = (event: FocusEvent) => {
		if (!this.#isField(event) || keepsFocus(event.target as Element)) return;
		this.#active = null;
		if (!this.options.addOnBlur || !this.canEdit) return;
		if (this.root?.contains(event.relatedTarget as Node | null)) return;
		// The field says what there is to add, also when the field did not take the attachment.
		const { value } = event.target as HTMLInputElement;
		if (!value.trim()) return;
		this.text = value;
		this.#addText();
	};
}

/** The largest number of lost texts that a message names. It counts the others. */
const MAX_NAMES = 5;

/** `last`, with a note about the texts that go away. A duplicate is not lost: it is in the list. */
function nameLost(
	last: TagsInputRejection,
	rejections: TagsInputRejection[],
	locale: string | undefined
): TagsInputRejection {
	const lost = [
		...new Set(rejections.filter(({ reason }) => reason !== 'duplicate').map(({ tag }) => tag))
	];
	if (lost.length === 0) return last;
	const more = lost.length > MAX_NAMES ? ` +${lost.length - MAX_NAMES}` : '';
	const tags = lost.slice(0, MAX_NAMES).join(', ') + more;
	const note = localize(locale, TAGS_INPUT_NOT_ADDED, { tags });
	return { ...last, message: `${last.message.replace(/\.$/, '')}. ${note}` };
}

/**
 * True for the blur of an element that stays the active one: only the window lost the focus, and the
 * user can come back to the text, for example after a copy in a different application.
 */
export function keepsFocus(element: Element): boolean {
	return (element.getRootNode() as Document | ShadowRoot).activeElement === element;
}

export function setTagsInputContext(context: TagsInputContext) {
	setContext(KEY, context);
}

export function useTagsInputContext(part: string): TagsInputContext {
	const context = getContext<TagsInputContext | undefined>(KEY);
	if (!context) throw new Error(`${part} must be used inside a TagsInput.Root`);
	return context;
}

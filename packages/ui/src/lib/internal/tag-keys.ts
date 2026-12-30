/*
 * The keys of the tags beside a text field, for `ComboBox` and `TagsInput`. The DOM focus stays in
 * the field: an arrow key marks a tag, and each component keeps which one in its own way.
 */
import { isRtl } from './rtl.js';

/** What a key does while a tag is marked. */
export type MarkedTagAction =
	/** Marks the tag at `index`. */
	| { type: 'mark'; index: number }
	/** Removes the marked tag. `next` is the index to mark in the list without it. */
	| { type: 'remove'; next: number | null }
	/** Goes back to the field. */
	| { type: 'leave' };

/** A shortcut of the browser or of the system, such as `Alt` and an arrow: it is not for the tags. */
export function isShortcut(event: KeyboardEvent): boolean {
	return event.ctrlKey || event.metaKey || event.altKey;
}

/** The tag that takes the place of a removed one, or the one before it at the end of the list. */
export function markAfterRemoval(index: number, count: number): number | null {
	return count > 1 ? Math.min(index, count - 2) : null;
}

/**
 * What the key does with the mark on the tag at `index` of `count`. It returns `null` for a key that
 * is not about the tags: each component says what that key does.
 */
export function markedTagAction(
	event: KeyboardEvent,
	index: number,
	count: number,
	rtl: boolean
): MarkedTagAction | null {
	if (isShortcut(event)) return null;
	switch (event.key) {
		case rtl ? 'ArrowRight' : 'ArrowLeft':
			return { type: 'mark', index: Math.max(index - 1, 0) };
		case rtl ? 'ArrowLeft' : 'ArrowRight':
			return index < count - 1 ? { type: 'mark', index: index + 1 } : { type: 'leave' };
		case 'Home':
			return { type: 'mark', index: 0 };
		case 'End':
			return { type: 'mark', index: count - 1 };
		case 'Backspace':
		case 'Delete':
			return { type: 'remove', next: markAfterRemoval(index, count) };
		default:
			return null;
	}
}

/**
 * True for the arrow key that goes from the start of the text to the tags before it. With `Shift`,
 * the key is for the selection of the text.
 */
export function isArrowToTags(event: KeyboardEvent, field: HTMLInputElement): boolean {
	if (isShortcut(event) || event.shiftKey) return false;
	if (event.key !== (isRtl(field) ? 'ArrowRight' : 'ArrowLeft')) return false;
	// An input with the type `email` has no selection to read.
	return field.selectionStart === null
		? field.value === ''
		: field.selectionStart === 0 && field.selectionEnd === 0;
}

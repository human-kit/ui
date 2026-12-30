/*
 * The keys of the tags beside a text field, for `ComboBox` and `TagsInput`. The DOM focus stays in
 * the field: an arrow key marks a tag, and each component keeps which one in its own way.
 */
import { isRtl } from './rtl.js';

/** A shortcut of the browser or of the system, such as `Alt` and an arrow: it is not for the tags. */
export function isShortcut(event: KeyboardEvent): boolean {
	return event.ctrlKey || event.metaKey || event.altKey;
}

/** The tag that takes the place of a removed one, or the one before it at the end of the list. */
export function markAfterRemoval(index: number, count: number): number | null {
	return count > 1 ? Math.min(index, count - 2) : null;
}

/**
 * What the key does while the tag at `index` of `count` is marked: the index of the tag to mark,
 * `'leave'` to go back to the field, or `'remove'`. It returns `null` for a key that is not about the
 * tags: each component says what that key does.
 */
export function markedTagAction(
	event: KeyboardEvent,
	index: number,
	count: number,
	rtl: boolean
): number | 'leave' | 'remove' | null {
	if (isShortcut(event)) return null;
	switch (event.key) {
		case rtl ? 'ArrowRight' : 'ArrowLeft':
			return Math.max(index - 1, 0);
		case rtl ? 'ArrowLeft' : 'ArrowRight':
			return index < count - 1 ? index + 1 : 'leave';
		case 'Home':
			return 0;
		case 'End':
			return count - 1;
		case 'Backspace':
		case 'Delete':
			return 'remove';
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

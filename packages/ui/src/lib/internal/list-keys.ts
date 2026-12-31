/*
 * The keys of a list under a text field, for `ComboBox` and `Autocomplete`. The DOM focus stays in
 * the field: a key moves the highlight of the list, or it is for the text.
 */
import type { VirtualFocusReturn } from '../hooks/use-virtual-focus.svelte.js';
import { isShortcut } from './shortcut.js';

/** The move of the highlight for each key that can move it. */
const MOVES = {
	ArrowDown: 'next',
	ArrowUp: 'previous',
	Home: 'first',
	End: 'last',
	PageDown: 'pageDown',
	PageUp: 'pageUp'
} as const;

/**
 * Whether a key edits or selects the text, such as `Shift+Home` or an arrow with `Alt`. The list
 * leaves it alone.
 */
export function isTextKey(event: KeyboardEvent): boolean {
	return (event.shiftKey || isShortcut(event)) && /^(Arrow|Home|End|Page)/.test(event.key);
}

/** Moves the highlight for `event` and takes the key. It gives `false` for any other key. */
export function moveHighlight(
	event: KeyboardEvent,
	list: Pick<VirtualFocusReturn, (typeof MOVES)[keyof typeof MOVES]>
): boolean {
	const move = MOVES[event.key as keyof typeof MOVES];
	if (!move || isTextKey(event)) return false;
	event.preventDefault();
	list[move]();
	return true;
}

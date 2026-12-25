/**
 * The mentions of a copied or cut text. `text/plain` stays the text that the field shows, for
 * other apps. A type of our own carries the tokens, thus a mention comes back only from a copy
 * of a mention field, and never because some text looks the same.
 */

import type { MentionToken } from './markup.js';
import type { MentionFieldState } from './history.js';

const TYPE = 'application/x-human-kit-mention';

/** Writes the selected part of a field and its whole mentions. False when it holds none. */
export function writeMentionClipboard(
	data: DataTransfer,
	{ text, ranges }: MentionFieldState,
	from: number,
	to: number
): boolean {
	const inside = ranges
		.filter(({ start, end }) => start >= from && end <= to)
		.map((range) => ({ ...range, start: range.start - from, end: range.end - from }));
	if (!inside.length) return false;
	const copy = { text: text.slice(from, to), ranges: inside };
	data.setData(TYPE, JSON.stringify(copy));
	data.setData('text/plain', copy.text);
	return true;
}

/**
 * Reads what `writeMentionClipboard` wrote, or null. Any page can write to the clipboard, thus
 * a token stays only where the field would show it as that same text.
 */
export function readMentionClipboard(
	data: DataTransfer,
	tokenText: (token: MentionToken) => string | null
): MentionFieldState | null {
	try {
		const { text, ranges } = JSON.parse(data.getData(TYPE)) as MentionFieldState;
		return {
			text,
			ranges: ranges.filter(({ start, end, token }) => text.slice(start, end) === tokenText(token))
		};
	} catch {
		return null;
	}
}

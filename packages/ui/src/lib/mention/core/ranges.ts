import type { MentionRange } from './markup.js';

/** One edit of a text: `[start, oldEnd)` of the old text became `[start, newEnd)` of the new. */
export type TextEdit = { start: number; oldEnd: number; newEnd: number };

/**
 * Finds the edit that turns `before` into `after`. A native field reports only the new value,
 * so the edit comes from the common start and end of the two strings.
 *
 * Typing `a` after `aa` has more than one answer. The caret after the edit settles it: the text
 * after the caret did not change, so the edit ends at the caret.
 */
export function diffText(before: string, after: string, caret?: number): TextEdit | null {
	if (before === after) return null;
	const shortest = Math.min(before.length, after.length);
	let suffix = 0;
	const maxSuffix = caret === undefined ? shortest : Math.min(shortest, after.length - caret);
	while (
		suffix < maxSuffix &&
		before.charCodeAt(before.length - 1 - suffix) === after.charCodeAt(after.length - 1 - suffix)
	) {
		suffix += 1;
	}
	let prefix = 0;
	const maxPrefix = shortest - suffix;
	while (prefix < maxPrefix && before.charCodeAt(prefix) === after.charCodeAt(prefix)) {
		prefix += 1;
	}
	return { start: prefix, oldEnd: before.length - suffix, newEnd: after.length - suffix };
}

/**
 * Moves the token ranges through an edit. A range before the edit stays, a range after it moves
 * by the change in length, and a range that the edit touches is removed: its text is now plain
 * text. An insertion right at the start or the end of a token does not touch it.
 */
export function applyTextEdit(ranges: readonly MentionRange[], edit: TextEdit): MentionRange[] {
	const delta = edit.newEnd - edit.oldEnd;
	const next: MentionRange[] = [];
	for (const range of ranges) {
		if (range.end <= edit.start) {
			next.push(range);
		} else if (range.start >= edit.oldEnd) {
			next.push(
				delta === 0 ? range : { ...range, start: range.start + delta, end: range.end + delta }
			);
		}
	}
	return next;
}

/** The token range that ends at `offset`, or null. */
export function rangeEndingAt(ranges: readonly MentionRange[], offset: number) {
	return ranges.find((range) => range.end === offset) ?? null;
}

/** The token range that starts at `offset`, or null. */
export function rangeStartingAt(ranges: readonly MentionRange[], offset: number) {
	return ranges.find((range) => range.start === offset) ?? null;
}

/** One part of a text for a highlight layer: plain text, or the text of a token. */
export type MentionTextPart =
	| { type: 'text'; text: string; start: number; end: number }
	| { type: 'token'; text: string; start: number; end: number; range: MentionRange };

/** Splits a text at its token ranges, for a layer that draws the tokens. */
export function splitMentionText(text: string, ranges: readonly MentionRange[]): MentionTextPart[] {
	const parts: MentionTextPart[] = [];
	let cursor = 0;
	for (const range of ranges) {
		if (range.start > cursor) {
			parts.push({
				type: 'text',
				text: text.slice(cursor, range.start),
				start: cursor,
				end: range.start
			});
		}
		parts.push({
			type: 'token',
			text: text.slice(range.start, range.end),
			start: range.start,
			end: range.end,
			range
		});
		cursor = range.end;
	}
	if (cursor < text.length) {
		parts.push({ type: 'text', text: text.slice(cursor), start: cursor, end: text.length });
	}
	return parts;
}

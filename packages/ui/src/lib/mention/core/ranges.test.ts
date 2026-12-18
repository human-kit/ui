import { describe, it, expect } from 'vitest';
import { applyTextEdit, diffText, splitMentionText } from './ranges.js';
import type { MentionRange } from './markup.js';

const token = { trigger: '@', id: '1', label: 'Ana' };
// "Hi @Ana and @Ana"
const ranges: MentionRange[] = [
	{ start: 3, end: 7, token },
	{ start: 12, end: 16, token }
];

describe('diffText', () => {
	it('finds an insertion, a deletion and a replacement', () => {
		expect(diffText('abc', 'abXc')).toEqual({ start: 2, oldEnd: 2, newEnd: 3 });
		expect(diffText('abc', 'ac')).toEqual({ start: 1, oldEnd: 2, newEnd: 1 });
		expect(diffText('abc', 'aXYc')).toEqual({ start: 1, oldEnd: 2, newEnd: 3 });
		expect(diffText('same', 'same')).toBeNull();
	});

	it('uses the caret when the edit has more than one answer', () => {
		// "aa" -> "aaa": the new "a" is at the caret.
		expect(diffText('aa', 'aaa', 1)).toEqual({ start: 0, oldEnd: 0, newEnd: 1 });
		expect(diffText('aa', 'aaa', 3)).toEqual({ start: 2, oldEnd: 2, newEnd: 3 });
	});
});

describe('applyTextEdit', () => {
	it('keeps a range before the edit and moves a range after it', () => {
		// Insert "!!" at 9, between the two tokens.
		expect(applyTextEdit(ranges, { start: 9, oldEnd: 9, newEnd: 11 })).toEqual([
			{ start: 3, end: 7, token },
			{ start: 14, end: 18, token }
		]);
	});

	it('keeps a range when the user types right at its end or its start', () => {
		expect(applyTextEdit(ranges, { start: 7, oldEnd: 7, newEnd: 8 })[0]).toEqual({
			start: 3,
			end: 7,
			token
		});
		expect(applyTextEdit(ranges, { start: 3, oldEnd: 3, newEnd: 4 })[0]).toEqual({
			start: 4,
			end: 8,
			token
		});
	});

	it('removes a range that the edit touches', () => {
		expect(applyTextEdit(ranges, { start: 5, oldEnd: 6, newEnd: 5 })).toEqual([
			{ start: 11, end: 15, token }
		]);
		// A delete of the whole token.
		expect(applyTextEdit(ranges, { start: 3, oldEnd: 7, newEnd: 3 })).toEqual([
			{ start: 8, end: 12, token }
		]);
	});
});

describe('splitMentionText', () => {
	it('splits the text at the ranges', () => {
		expect(splitMentionText('Hi @Ana and @Ana!', ranges)).toEqual([
			{ type: 'text', text: 'Hi ', start: 0, end: 3 },
			{ type: 'token', text: '@Ana', start: 3, end: 7, range: ranges[0] },
			{ type: 'text', text: ' and ', start: 7, end: 12 },
			{ type: 'token', text: '@Ana', start: 12, end: 16, range: ranges[1] },
			{ type: 'text', text: '!', start: 16, end: 17 }
		]);
	});

	it('gives one text part without ranges', () => {
		expect(splitMentionText('plain', [])).toEqual([
			{ type: 'text', text: 'plain', start: 0, end: 5 }
		]);
	});
});

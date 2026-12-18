import { describe, it, expect } from 'vitest';
import {
	mentionSegmentsToText,
	mentionTextToSegments,
	parseMentions,
	serializeMentions,
	readMentionToken,
	type MentionSegment
} from './markup.js';

const ana = { trigger: '@', id: 'user:42', label: 'Ana Gómez' };

function roundTrip(segments: MentionSegment[], triggers?: string[]) {
	const text = serializeMentions(segments, { triggers });
	return { text, back: parseMentions(text, { triggers }) };
}

describe('serializeMentions', () => {
	it('writes a token with the trigger first, the label in brackets and the id in parentheses', () => {
		expect(serializeMentions(['Hi ', ana, '!'])).toBe('Hi @[Ana Gómez](user:42)!');
	});

	it('writes a number id as text, and leaves out the data', () => {
		expect(
			serializeMentions([{ trigger: '#', id: 7, label: 'design', data: { color: 'red' } }])
		).toBe('#[design](7)');
	});

	it('joins adjacent plain strings', () => {
		expect(serializeMentions(['a', 'b', ana, 'c', 'd'])).toBe('ab@[Ana Gómez](user:42)cd');
	});
});

describe('parseMentions', () => {
	it('reads tokens and plain text', () => {
		expect(parseMentions('Hi @[Ana Gómez](user:42)!')).toEqual(['Hi ', ana, '!']);
	});

	it('gives an id back as a string', () => {
		expect(parseMentions('#[design](7)')).toEqual([{ trigger: '#', id: '7', label: 'design' }]);
	});

	it('keeps text that is not a full token as plain text', () => {
		expect(parseMentions('@[open bracket')).toEqual(['@[open bracket']);
		expect(parseMentions('@[label] no id')).toEqual(['@[label] no id']);
		expect(parseMentions('see [a link](https://x.y)')).toEqual(['see [a link](https://x.y)']);
	});

	it('reads only the given triggers', () => {
		expect(parseMentions('![img](a.png) @[Ana](1)', { triggers: ['@'] })).toEqual([
			'![img](a.png) ',
			{ trigger: '@', id: '1', label: 'Ana' }
		]);
	});

	it('reads a trigger of more than one character', () => {
		expect(parseMentions('x ::[smile](emoji:1)', { triggers: [':', '::'] })).toEqual([
			'x ',
			{ trigger: '::', id: 'emoji:1', label: 'smile' }
		]);
	});

	it('reads two tokens with nothing between them', () => {
		expect(parseMentions('@[A](1)#[B](2)')).toEqual([
			{ trigger: '@', id: '1', label: 'A' },
			{ trigger: '#', id: '2', label: 'B' }
		]);
	});
});

describe('round trip', () => {
	const cases: Array<[string, MentionSegment[]]> = [
		['a plain token', ['Hi ', ana, ' bye']],
		['a ] in a label', [{ trigger: '@', id: '1', label: 'Ana ] Gómez' }]],
		['a ) in an id', [{ trigger: '@', id: 'user:(42)', label: 'Ana' }]],
		['brackets in a label', [{ trigger: '@', id: '1', label: '[team] [ops]' }]],
		['backslashes in a label and an id', [{ trigger: '@', id: 'a\\b', label: 'C:\\path\\' }]],
		['a ( and a ] in both', [{ trigger: '#', id: '](x', label: '(y)[' }]],
		['typed markup in plain text', ['look: @[not a token](1) ok']],
		['an escaped sequence in plain text', ['@\\[ and @\\\\[ stay']],
		['a trigger at the end of plain text before a token', ['mail me@', ana]],
		['a backslash at the end of plain text before a token', ['ends with \\', ana]],
		['an empty label and an empty id', [{ trigger: '@', id: '', label: '' }]],
		['plain text with brackets and no trigger', ['a [b] (c) d']],
		['an emoji trigger', ['hi ', { trigger: '😀', id: 'smile', label: 'Smile' }]]
	];

	it.each(cases)('keeps %s', (_name, segments) => {
		const triggers = ['@', '#', '😀'];
		const { back } = roundTrip(segments, triggers);
		expect(back).toEqual(segments);
	});

	it('keeps typed markup in plain text with the default triggers', () => {
		const segments = ['look @[x](1) and #[y](2)', ana];
		expect(parseMentions(serializeMentions(segments))).toEqual(segments);
	});

	it('changes nothing in plain text without a trigger before a bracket', () => {
		expect(serializeMentions(['C:\\path [1] (2)'])).toBe('C:\\path [1] (2)');
	});

	it('escapes the characters of the markup', () => {
		expect(serializeMentions([{ trigger: '@', id: 'a)b', label: 'x]y' }])).toBe('@[x\\]y](a\\)b)');
		expect(serializeMentions(['typed @[x](1)'])).toBe('typed @\\[x](1)');
	});
});

describe('mentionSegmentsToText', () => {
	it('gives the plain text and the token ranges', () => {
		expect(mentionSegmentsToText(['Hi ', ana, '!'])).toEqual({
			text: 'Hi @Ana Gómez!',
			ranges: [{ start: 3, end: 13, token: ana }]
		});
	});

	it('uses a custom token text', () => {
		expect(mentionSegmentsToText([ana], (token) => token.label).text).toBe('Ana Gómez');
	});

	it('is the opposite of mentionTextToSegments', () => {
		const segments: MentionSegment[] = ['a ', ana, ' b ', { trigger: '#', id: '1', label: 'x' }];
		const { text, ranges } = mentionSegmentsToText(segments);
		expect(mentionTextToSegments(text, ranges)).toEqual(segments);
	});
});

describe('readMentionToken', () => {
	it('reads one token at the index, with escapes', () => {
		const text = 'Hi @[Ana \\[G\\]](user:\\(42\\)) and more';
		expect(readMentionToken(text, 3)).toEqual({
			token: { trigger: '@', id: 'user:(42)', label: 'Ana [G]' },
			end: 28
		});
		expect(text.slice(28)).toBe(' and more');
	});

	it('gives null when no full token starts at the index', () => {
		expect(readMentionToken('@[Ana]', 0)).toBeNull();
		expect(readMentionToken('@[Ana](1', 0)).toBeNull();
		expect(readMentionToken('a[Ana](1)', 0)).toBeNull();
		expect(readMentionToken('x @[Ana](1)', 0)).toBeNull();
	});

	it('reads only the given triggers, the longest first', () => {
		expect(readMentionToken('#[x](1)', 0, { triggers: ['@'] })).toBeNull();
		expect(readMentionToken('::[x](1)', 0, { triggers: [':', '::'] })?.token.trigger).toBe('::');
		expect(readMentionToken('😀[x](1)', 0)?.token.trigger).toBe('😀');
	});
});

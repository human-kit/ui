import { describe, it, expect } from 'vitest';
import { defaultMentionBoundary, detectMentionTrigger } from './trigger.js';

const at = [{ char: '@' }];

describe('detectMentionTrigger', () => {
	it('finds a trigger at the start of the text', () => {
		expect(detectMentionTrigger('@an', at)).toEqual({
			trigger: '@',
			query: 'an',
			start: 0,
			length: 3
		});
	});

	it('finds a trigger with an empty query', () => {
		expect(detectMentionTrigger('Hi @', at)).toEqual({
			trigger: '@',
			query: '',
			start: 3,
			length: 1
		});
	});

	it('finds a trigger after a space, a line break or a punctuation mark', () => {
		expect(detectMentionTrigger('a @b', at)?.query).toBe('b');
		expect(detectMentionTrigger('a\n@b', at)?.query).toBe('b');
		expect(detectMentionTrigger('(@b', at)?.query).toBe('b');
		expect(detectMentionTrigger('"@b', at)?.query).toBe('b');
	});

	it('does not find a trigger in the middle of a word', () => {
		expect(detectMentionTrigger('mail@example', at)).toBeNull();
		expect(detectMentionTrigger('a1@b', at)).toBeNull();
	});

	it('ends the query at a space or a line break', () => {
		expect(detectMentionTrigger('@ana ', at)).toBeNull();
		expect(detectMentionTrigger('@ana gómez', at)).toBeNull();
		expect(detectMentionTrigger('@ana\nx', at)).toBeNull();
	});

	it('ends the query at the maximum length', () => {
		expect(detectMentionTrigger('@abcd', [{ char: '@', maxLength: 4 }])?.query).toBe('abcd');
		expect(detectMentionTrigger('@abcde', [{ char: '@', maxLength: 4 }])).toBeNull();
	});

	it('lets the query hold spaces when the trigger allows them', () => {
		const rules = [{ char: '@', allowSpaces: true }];
		expect(detectMentionTrigger('hi @Ana Gó', rules)?.query).toBe('Ana Gó');
		expect(detectMentionTrigger('hi @ Ana', rules)).toBeNull();
		expect(detectMentionTrigger('@Ana\nGó', rules)).toBeNull();
	});

	it('uses a custom boundary', () => {
		const anywhere = [{ char: '$', boundary: () => true }];
		expect(detectMentionTrigger('price$usd', anywhere)?.query).toBe('usd');
		const spaceOnly = [{ char: '@', boundary: (char: string) => char === ' ' }];
		expect(detectMentionTrigger('(@a', spaceOnly)).toBeNull();
	});

	it('uses only the trigger nearest to the caret', () => {
		// The nearest trigger is in a word: there is no mention, not one that starts further back.
		expect(detectMentionTrigger('@ab@cd', at)).toBeNull();
		expect(detectMentionTrigger('@@ab', at)?.query).toBe('ab');
	});

	it('picks the nearest of more than one trigger', () => {
		const rules = [{ char: '@' }, { char: '#' }, { char: '/' }];
		expect(detectMentionTrigger('@ana #des', rules)).toMatchObject({ trigger: '#', query: 'des' });
		expect(detectMentionTrigger('#des @an', rules)).toMatchObject({ trigger: '@', query: 'an' });
		expect(detectMentionTrigger('/', rules)).toMatchObject({ trigger: '/', query: '' });
	});

	it('prefers a nearer trigger to one that allows spaces', () => {
		const rules = [{ char: '#', allowSpaces: true }, { char: '@' }];
		expect(detectMentionTrigger('#a b @c', rules)).toMatchObject({ trigger: '@', query: 'c' });
		expect(detectMentionTrigger('#a b c', rules)).toMatchObject({ trigger: '#', query: 'a b c' });
	});

	it('reads a trigger of more than one character, and prefers the longest one', () => {
		const rules = [{ char: ':' }, { char: '::' }];
		expect(detectMentionTrigger('hi ::sm', rules)).toMatchObject({
			trigger: '::',
			query: 'sm',
			start: 3,
			length: 4
		});
	});

	it('gives no match without a trigger', () => {
		expect(detectMentionTrigger('', at)).toBeNull();
		expect(detectMentionTrigger('plain text', at)).toBeNull();
		expect(detectMentionTrigger('@x', [{ char: '' }])).toBeNull();
	});
});

describe('defaultMentionBoundary', () => {
	it('accepts a space and a punctuation mark, and refuses a letter or a digit', () => {
		expect(defaultMentionBoundary(' ')).toBe(true);
		expect(defaultMentionBoundary('\t')).toBe(true);
		expect(defaultMentionBoundary(',')).toBe(true);
		expect(defaultMentionBoundary('a')).toBe(false);
		expect(defaultMentionBoundary('é')).toBe(false);
		expect(defaultMentionBoundary('4')).toBe(false);
	});
});

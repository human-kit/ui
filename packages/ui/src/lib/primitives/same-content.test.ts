import { describe, expect, it } from 'vitest';
import { sameContent } from './same-content.js';

describe('sameContent', () => {
	it.each([
		['arrays', [1, 'a'], [1, 'a'], [1, 'b']],
		['the order of an array', ['a', 'b'], ['a', 'b'], ['b', 'a']],
		['arrays of another length', ['a'], ['a'], ['a', 'b']],
		['Sets, in any order', new Set(['a', 'b']), new Set(['b', 'a']), new Set(['a', 'c'])],
		['Maps', new Map([['a', 1]]), new Map([['a', 1]]), new Map([['a', 2]])],
		['objects, in any order', { a: 1, b: 2 }, { b: 2, a: 1 }, { a: 1, b: 3 }],
		['objects with another key', { a: undefined }, { a: undefined }, { b: undefined }],
		['kinds of object', ['a'], ['a'], new Set(['a'])]
	])('compares %s', (_, first, same, other) => {
		const isSame = sameContent(first);
		expect(isSame(same)).toBe(true);
		expect(isSame(other)).toBe(false);
		// The next one is compared with the last one, not with the first one.
		expect(isSame(same)).toBe(false);
	});

	it('takes no value, and an object that it does not know, as a change', () => {
		const isSame = sameContent(undefined);
		expect(isSame(null)).toBe(false);
		expect(isSame(['a'])).toBe(false);
		expect(isSame(undefined)).toBe(false);
		expect(sameContent(new Date(0))(new Date(0))).toBe(false);
	});

	it('does not use up an iterator', () => {
		const keys = ['a', 'b'].values();
		const isSame = sameContent(keys);
		expect(isSame(['a', 'b'].values())).toBe(false);
		expect([...keys]).toEqual(['a', 'b']);
	});

	it('sees that the last object changed in place', () => {
		const list = ['a'];
		const isSame = sameContent(list);
		list.push('b');
		expect(isSame(['a', 'b'])).toBe(false);
		const next = ['a'];
		expect(isSame(next)).toBe(false);
		next.push('b');
		expect(isSame(['a'])).toBe(false);
	});
});

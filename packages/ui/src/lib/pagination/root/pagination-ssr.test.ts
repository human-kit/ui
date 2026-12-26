// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import { paginationRange } from '../range.js';
import PaginationTest from './pagination-test.svelte';

describe('Pagination SSR', () => {
	it('writes links that work with no JavaScript', () => {
		const { body } = render(PaginationTest, {
			props: { count: 20, page: 5, href: (page: number) => `/list?page=${page}` }
		});
		expect(body.match(/href="[^"]*"/g)).toEqual(
			[1, 4, 1, 4, 5, 6, 20, 6, 20].map((page) => `href="/list?page=${page}"`)
		);
		expect(body).toMatch(/<a[^>]*aria-current="page"[^>]*>/);
		expect(body).toContain('rel="prev"');
		expect(body).not.toContain('<button type');
	});
});

describe('paginationRange', () => {
	it.each([0, 1, 2])('has a constant number of places with %i siblings', (siblings) => {
		const places = 5 + 2 * siblings;
		for (const count of [1, places, places + 1, 50]) {
			for (let page = 1; page <= count; page++) {
				const range = paginationRange(page, count, siblings);
				expect(range).toHaveLength(Math.min(count, places));
				expect(new Set(range).size).toBe(range.length);
				const numbers = range.map((place, index) => {
					if (typeof place === 'number') return place;
					// A gap hides two pages or more: a gap in the place of one page helps nobody.
					const [before, after] = [range[index - 1], range[index + 1]] as number[];
					expect(after - before).toBeGreaterThan(2);
					return before + 1;
				});
				expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
				for (let near = page - siblings; near <= page + siblings; near++)
					if (near >= 1 && near <= count) expect(range).toContain(near);
			}
		}
	});
});

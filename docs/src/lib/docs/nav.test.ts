import { describe, expect, it } from 'vitest';
import { isNew, nav, NEW_SINCE } from './nav.js';

const pages = Object.keys(import.meta.glob('/src/content/*/index.md')).map((path) =>
	path.split('/').at(-2)!
);
const items = nav.flatMap((group) => group.items);

describe('nav', () => {
	it('has a content page for each item with a since version', () => {
		const missing = items.filter((item) => item.since && !pages.includes(item.slug));
		expect(missing.map((item) => item.slug)).toEqual([]);
	});

	it('marks as new only the items of the release in NEW_SINCE', () => {
		expect(isNew({ slug: 'a', title: 'A', since: NEW_SINCE })).toBe(true);
		expect(isNew({ slug: 'a', title: 'A', since: '0.0.1' })).toBe(false);
		expect(isNew({ slug: 'a', title: 'A' })).toBe(false);
		// A release that moves the constant and marks nothing would hide every badge.
		expect(items.some(isNew)).toBe(true);
	});
});

// @vitest-environment node

import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import OwnDataTest from './own-data-test.svelte';

const data = [
	{ s: 'a', k: 'x', v: 1 },
	{ s: 'b', k: 'y', v: 2 },
	{ s: 'a', k: 'z', v: 3 }
];

// The axis before the mark reads the scales before they know the categories of the mark.
describe('Chart: a mark with its own rows after an axis, SSR', () => {
	it.each([
		{ mark: 'Bar' },
		{ mark: 'Bar', stacked: true },
		{ mark: 'Bar', horizontal: true, labels: true },
		{ mark: 'Bar', radius: 3, labels: true },
		{ mark: 'Line' },
		{ mark: 'Area' },
		{ mark: 'Area', stacked: true },
		{ mark: 'Dot' }
	] as const)('has no shape without a place: %j', (props) => {
		const { body } = render(OwnDataTest, { props: { ...props, data } });
		expect(body.match(/="[^"]*NaN[^"]*"/g) ?? []).toEqual([]);
		expect(body).not.toContain('d="L');

		const points = body.match(/<\w+ [^>]*data-point=""[^>]*>/g) ?? [];
		expect(points).toHaveLength(3);
		// Without a place it has no size and no path, and it is still a point.
		for (const point of points) {
			expect(point).not.toMatch(/ (d|r|cx|cy|x|y|width|height)="/);
			expect(point).toMatch(/ id="[^"]+" role="img" tabindex="(0|-1)" aria-label="/);
		}
	});
});

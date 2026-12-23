// @vitest-environment node

import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import OwnDataTest from './own-data-test.svelte';

const data = [
	{ s: 'a', k: 'x', v: 1 },
	{ s: 'b', k: 'y', v: 2 },
	{ s: 'a', k: 'z', v: 3 }
];

// The axis before the mark reads the scales before they know the categories of the mark. The server
// then renders the chart again.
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
	] as const)('has each point at its place: %j', (props) => {
		const { body } = render(OwnDataTest, { props: { ...props, data } });
		expect(body.match(/="[^"]*NaN[^"]*"/g) ?? []).toEqual([]);
		expect(body).not.toContain('d="L');

		const points = body.match(/<\w+ [^>]*data-point=""[^>]*>/g) ?? [];
		expect(points).toHaveLength(3);
		const places = points.map((point) => point.match(/ (d|cx|cy|x|y)="[^"]+"/g)?.join());
		expect(places).not.toContain(undefined);
		expect(new Set(places).size).toBe(3);
		for (const point of points) {
			expect(point).toMatch(/ id="chart-own-m0-[^"]+" role="img" tabindex="(0|-1)" aria-label="/);
		}
		expect(points.filter((point) => point.includes('tabindex="0"'))).toHaveLength(1);
	});
});

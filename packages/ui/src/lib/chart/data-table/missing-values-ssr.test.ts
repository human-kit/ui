// @vitest-environment node

import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { scaleBand } from '../scales/band.js';
import ValuesTest from '../root/values-test.svelte';

const data = [
	{ k: 'Jan', v: 1 },
	{ k: 'Feb', v: null },
	{ k: 'Mar', v: 3 }
];

describe('Chart.DataTable: a row without a value, SSR', () => {
	it.each([false, true])('keeps the row, with an empty cell; own data: %s', (own) => {
		const { body } = render(ValuesTest, {
			props: { mark: 'Bar', data, own, xScale: { type: scaleBand } }
		});
		const table = body.slice(body.indexOf('<tbody')).replace(/<!--.*?-->/g, '');
		const cells = [...table.matchAll(/<(th|td)[^>]*>([^<]*)</g)].map((match) => match[2]);
		expect(cells).toEqual(['Jan', '1', 'Feb', '', 'Mar', '3']);
	});
});

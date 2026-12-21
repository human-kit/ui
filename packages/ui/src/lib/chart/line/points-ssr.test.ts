// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import PointsTest, { rows } from './points-test.svelte';

describe('Chart: the points of a mark, SSR', () => {
	it.each(['line', 'area', 'dot'] as const)('makes an element for each point of a %s', (mark) => {
		const { body } = render(PointsTest, { props: { mark, data: rows(0, 60) } });

		expect(body.match(/data-point=""/g)).toHaveLength(120);
		expect(body.match(/tabindex="0"/g)).toHaveLength(1);
		expect(body.match(/tabindex="-1"/g)).toHaveLength(119);
		const name = mark === 'dot' ? 'B, 59, 30' : '59, B, 30';
		expect(body).toContain(`id="chart-t-m0-1-59" role="img" tabindex="-1" aria-label="${name}"`);
	});

	it('writes the name of a series as text, not as markup', () => {
		const { body } = render(PointsTest, { props: { data: rows(0, 1, ['<a b="c">&']) } });

		expect(body).toContain('aria-label="0, &lt;a b=&quot;c&quot;>&amp;, 0"');
	});
});

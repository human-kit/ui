// @vitest-environment node

import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { scaleTime } from '../scales/time.js';
import ValuesTest from './values-test.svelte';

describe('Chart: a chart without values, SSR', () => {
	it('draws the lines of the axes and no tick', () => {
		const { body } = render(ValuesTest, { props: { data: [], xScale: { type: scaleTime } } });
		expect(body.match(/data-axis-line/g)).toHaveLength(2);
		expect(body).not.toContain('data-tick');
		expect(body).not.toContain('NaN');
	});
});

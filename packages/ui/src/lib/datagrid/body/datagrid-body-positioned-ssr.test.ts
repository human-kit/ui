// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import DataGridBodyPositionedTest from './datagrid-body-positioned-test.svelte';

describe('DataGrid.Body positioned rows on the server', () => {
	it('places the first rows and sizes the body in the server markup', () => {
		const { body } = render(DataGridBodyPositionedTest);

		expect(body).toContain('height: 10800px');
		const tops = [...body.matchAll(/data-item-id="([^"]+)"[^>]*?translateY\((\d+)px\)/g)].map(
			(match) => [match[1], Number(match[2])]
		);
		// The group header at the top, then its rows below its 40px.
		expect(tops.slice(0, 3)).toEqual([
			['group-0', 0],
			['row-0', 40],
			['row-1', 72]
		]);
		expect(body).not.toContain('data-virtual-spacer');
	});
});

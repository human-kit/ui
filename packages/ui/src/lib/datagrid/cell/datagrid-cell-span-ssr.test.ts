// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import DataGridCellSpanTest from './datagrid-cell-span-test.svelte';

describe('DataGrid.Cell span on the server', () => {
	it('writes the width of the filler in the server HTML', () => {
		const { body } = render(DataGridCellSpanTest);

		const filler = body.match(/<div[^>]*data-filler="(\d+):(\d+)"[^>]*>/);
		expect(filler).not.toBeNull();
		const style = filler![0].match(/style="([^"]*)"/)![1];
		expect(style).toMatch(/flex:\d+ 0 [1-9]\d*(\.\d+)?px;min-width:[1-9]\d*(\.\d+)?px/);
	});
});

import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import DataGridTest from '../root/datagrid-test.svelte';

describe('DataGrid.Row', () => {
	it('reflects selection state through data attributes', async () => {
		await render(DataGridTest, { initialSelectedKeys: ['danilo'] });
		expect(
			document.querySelector('[data-datagrid-body] [role="row"]')?.getAttribute('data-selected')
		).toBe('true');
	});
});

import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import DataGridTest from '../root/datagrid-test.svelte';

describe('DataGrid.Column', () => {
	it('registers column metadata without rendering an extra wrapper element', async () => {
		await render(DataGridTest);
		expect(document.querySelectorAll('[data-datagrid-header] [role="columnheader"]').length).toBe(
			2
		);
		expect(document.querySelector('[data-datagrid-column]')).toBeFalsy();
	});
});

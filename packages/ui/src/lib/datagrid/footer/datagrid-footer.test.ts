import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import DataGridTest from '../root/datagrid-test.svelte';

describe('DataGrid.Footer', () => {
	it('renders footer summary content', async () => {
		await render(DataGridTest);
		expect(document.querySelector('[data-datagrid-footer]')?.textContent).toContain('3 users');
	});
});

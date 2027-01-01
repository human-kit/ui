import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import DataGridTest from '../root/datagrid-test.svelte';

describe('DataGrid.Header', () => {
	it('renders a table head section', async () => {
		await render(DataGridTest);
		expect(document.querySelector('[data-datagrid-header][data-datagrid-header]')).toBeTruthy();
	});
});

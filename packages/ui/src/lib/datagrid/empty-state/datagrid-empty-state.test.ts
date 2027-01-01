import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import DataGridTest from '../root/datagrid-test.svelte';

describe('DataGrid.EmptyState', () => {
	it('renders a single semantic row when the body is empty', async () => {
		await render(DataGridTest, { rows: [] });
		expect(document.querySelectorAll('[data-datagrid-body] [role="row"][data-empty]').length).toBe(
			1
		);
	});
});

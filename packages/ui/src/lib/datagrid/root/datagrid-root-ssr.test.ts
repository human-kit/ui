// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import { VERSION } from 'svelte/compiler';
import DataGridSsrWrapperTest from './datagrid-ssr-wrapper-test.svelte';
import DataGridSsrMinWidthTest from './datagrid-root-ssr-min-width-test.svelte';

// Before 5.39, a server makes the list of an `{#each}` before the components above it in the same
// fragment, thus the fixture does not see its own columns. No code of the library can change that.
const wrapperTest = Number(VERSION.split('.')[1]) < 39 ? it.fails : it;

describe('DataGrid.Root SSR', () => {
	wrapperTest('renders registry-driven wrapper columns and cells on the server render pass', () => {
		const { body } = render(DataGridSsrWrapperTest);

		expect(body).toContain('Email');
		expect(body).toContain('Group');
		expect(body).toContain('danilo@example.com');
		expect(body).toContain('Developer');
	});

	it('reserves ssrMinDataGridWidth on the server so the table does not grow on hydration', () => {
		const { body } = render(DataGridSsrMinWidthTest);

		const tableTag = body.match(/<div[^>]*role="grid"[^>]*>/)?.[0] ?? '';
		// The columns only register after the root serializes, so the table
		// cannot derive its own minimum width yet — ssrMinDataGridWidth fills that
		// gap up-front.
		expect(tableTag).toContain('min-width: 1058px');
	});

	it('writes the rules of the column widths after the columns', () => {
		const { body } = render(DataGridSsrMinWidthTest);

		expect(body).toMatch(/<style>\[data-column-token="[^"]+"\]\{flex:/);
	});
});

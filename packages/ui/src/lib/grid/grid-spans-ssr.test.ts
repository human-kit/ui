// @vitest-environment node

import { describe, expect, it } from 'vitest';
import type { Component } from 'svelte';
import { render } from 'svelte/server';
import Grid from './grid.svelte';

const items = [
	{ id: 1, note: 'long', qty: 1, price: 2 },
	{ id: 2, note: 'ok', qty: 3, price: 4 }
];

describe('Grid column spans and row heights SSR', () => {
	it('renders one cell for a span and the height of each row', () => {
		const { body } = render(Grid as unknown as Component<Record<string, unknown>>, {
			props: {
				items,
				'aria-label': 'Lines',
				rowHeight: (row: { id: number }) => (row.id === 1 ? 60 : undefined),
				columns: [
					{ accessorKey: 'note', colSpan: (row: { id: number }) => (row.id === 1 ? 2 : 1) },
					{ accessorKey: 'qty' },
					{ accessorKey: 'price', width: 80 }
				]
			}
		});
		const rows = body.split('role="row"').slice(2);
		expect(rows[0]).toContain('aria-colspan="2"');
		expect(rows[0]).toContain('height:60px');
		expect(rows[0].match(/role="gridcell"/g)).toHaveLength(2);
		expect(rows[1]).toContain('height:32px');
		expect(rows[1].match(/role="gridcell"/g)).toHaveLength(3);
	});
});

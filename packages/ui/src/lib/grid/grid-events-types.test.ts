import { describe, expect, it } from 'vitest';
import type { CellEvents, GridHit, HeaderEvents, RowEvents, SectionEvents } from './index.js';

// The checks are in the types: `pnpm check` fails when an `@ts-expect-error` has no error.
type Order = { id: number; total: number };

describe('Grid event types', () => {
	it('takes the names of the event attributes, with the data first', () => {
		const rows: RowEvents<Order> = {
			oncontextmenu: (order, event) => [order.total, event.clientX],
			onkeydown: (_, event) => event.key,
			onpointerenter: (order, event) => [order.id, event.pointerId]
		};
		const cells: CellEvents<Order> = {
			ondblclick: ({ row, column }) => [row.total, column.id]
		};
		const headers: HeaderEvents<Order> = { onclick: ({ column, sort }) => [column.id, sort] };
		const sections: SectionEvents<Order> = { onclick: ({ row, key }) => [row.total, key] };
		expect([rows, cells, headers, sections]).toHaveLength(4);
	});

	it('rejects a name that is not an attribute of an event that the grid gets', () => {
		// @ts-expect-error the name of an attribute starts with `on`
		const bare: RowEvents<Order> = { dblclick: () => {} };
		// @ts-expect-error the names of the attributes are in lower case
		const camel: CellEvents<Order> = { onDblClick: () => {} };
		// @ts-expect-error `focus` does not bubble, so use `onfocusin`
		const focus: RowEvents<Order> = { onfocus: () => {} };
		// @ts-expect-error the grid gets no `scroll` from a row
		const scroll: RowEvents<Order> = { onscroll: () => {} };
		expect([bare, camel, focus, scroll]).toHaveLength(4);
	});

	it('narrows a hit by its part', () => {
		const total = (hit: GridHit<Order>) => {
			if (hit.part === 'header' || hit.part === 'footer') {
				// @ts-expect-error a header and a foot have no row
				return hit.row;
			}
			return hit.row.total;
		};
		expect(
			total({ part: 'row', row: { id: 1, total: 5 }, key: 1, index: 0, selected: false })
		).toBe(5);
	});
});

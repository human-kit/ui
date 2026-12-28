/* eslint-disable @typescript-eslint/no-explicit-any -- the fixture turns modules on by name, so no type can say which ones there are */
/** Two parts of the grid at one time: each of these was wrong with one part that did not know of the other. */
import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import Fixture from './grid-random-test.svelte';

type Row = {
	id: number;
	name: string;
	country: string | null;
	total: number | null;
	done: boolean;
	date: string;
	parent: number | null;
	section?: boolean;
};
const row = (id: number, more: Partial<Row> = {}): Row => ({
	id,
	name: `N${id}`,
	country: 'AR',
	total: id,
	done: false,
	date: '2026-01-01',
	parent: null,
	...more
});
const rows = (n: number, more: (i: number) => Partial<Row> = () => ({})) =>
	Array.from({ length: n }, (_, i) => row(i + 1, more(i)));

const later = (ms = 80) => new Promise((done) => setTimeout(done, ms));

async function open(first: Row[], modules: string[], init: Record<string, unknown> = {}) {
	let made: any;
	const page = render(
		Fixture as any,
		{
			first,
			on: Object.fromEntries(modules.map((name) => [name, true])),
			init,
			onready: (parts: any) => (made = parts)
		} as any
	);
	await later();
	const root = page.container.querySelector<HTMLElement>('[role=grid],[role=treegrid]')!;
	const body = () =>
		[...root.querySelectorAll<HTMLElement>('[data-grid-body]>[role=row]')].sort(
			(a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top
		);
	return {
		grid: made.grid,
		root,
		body,
		set: made.set as (next: Row[]) => void,
		items: made.get as () => Row[],
		/** Changes props of the grid that is on the page. */
		props: made.live as (next: Record<string, unknown>) => void,
		keys: () => Array.from({ length: made.grid.count }, (_, p) => made.grid.keyAt(p)),
		text: () => root.innerText.replace(/\s+/g, ' '),
		tabStops: () =>
			[...root.querySelectorAll<HTMLElement>('[tabindex="0"]')].filter(
				(e) => e.getClientRects().length
			),
		/** The space between each row and the next one. It is 0 for all of them. */
		gaps: () => {
			const boxes = body().map((r) => r.getBoundingClientRect());
			return boxes.slice(1).map((box, i) => Math.round(box.top - boxes[i].bottom));
		},
		close: () => page.unmount()
	};
}

afterEach(async () => {
	// The cursor of an earlier file can be over the grid.
	await userEvent.hover(document.body, { position: { x: 0, y: 0 } });
});

describe('an option with no value', () => {
	it('is the default, at the start and later', async () => {
		const page = await open(rows(5), ['checks'], {
			keyboardNavigation: undefined,
			rowHeight: undefined
		});
		expect(page.tabStops()).toHaveLength(1);
		page.props({ keyboardNavigation: 'row', rowHeight: 50 });
		await later();
		page.props({ keyboardNavigation: undefined, rowHeight: undefined });
		await later();
		expect(page.tabStops()).toHaveLength(1);
		expect(page.body()[0].offsetHeight).toBe(32);
	});
});

describe('columns', () => {
	it('does nothing for the width of the content of a hidden column', async () => {
		const page = await open(rows(3), [], { defaultHiddenColumns: ['total'] });
		expect(() => page.grid.autoSizeColumn('total')).not.toThrow();
	});

	it('gives a new column with a total its value in the total of all rows', async () => {
		const page = await open(rows(3), ['grouping', 'duplicating'], { grandTotal: 'bottom' });
		page.grid.copies.add('total');
		await later();
		expect(page.grid.expansion.aggregate(null, 'total~1')).toBe(6);
		expect(page.text()).toContain('Total 6 6');
	});
});

describe('pinned columns', () => {
	it('stay in view in the pinned rows and under a title of a column group', async () => {
		const page = await open(rows(5), ['menus', 'rowPinning', 'headerGroups'], {
			defaultColumnPins: { country: 'left', total: 'left', done: 'left' }
		});
		page.root.scrollLeft = 300;
		await later();
		const start = page.root.getBoundingClientRect().left;
		const first = [...page.root.querySelectorAll('[role=row]')].map((r) => {
			const pinned = r.querySelector('[data-pinned]')!;
			return Math.round(pinned.getBoundingClientRect().left - start);
		});
		expect(first).toHaveLength(8);
		expect(new Set(first)).toEqual(new Set([0]));
	});
});

describe('the line after the last pinned column', () => {
	it('goes through the pinned rows too', async () => {
		const page = await open(rows(5), ['menus', 'rowPinning'], {
			defaultColumnPins: { country: 'left', total: 'left' }
		});
		const edges = [...page.root.querySelectorAll('[role=row]')].map((r) =>
			[...r.querySelectorAll<HTMLElement>('[data-pin-edge]')].map(
				(c) => c.dataset.column ?? c.dataset.pinnedCell
			)
		);
		expect(edges).toHaveLength(7);
		for (const edge of edges) expect(edge).toEqual(['total']);
	});
});

describe('the key `*` in a tree', () => {
	it('opens the rows of the same level from the cell with the arrow', async () => {
		const page = await open(
			[row(1), row(2, { parent: 1 }), row(3), row(4, { parent: 3 })],
			['tree'],
			{ defaultExpanded: false }
		);
		expect(page.keys()).toEqual([1, 3]);
		page.grid.focus(0, 'name');
		await userEvent.keyboard('*');
		await later();
		expect(page.keys()).toEqual([1, 2, 3, 4]);
	});
});

describe('an editor whose value takes time to check', () => {
	it('does not get the keys that come after Tab', async () => {
		const page = await open(rows(2), ['editing'], { __slow: true });
		page.grid.edit.start(1, 'name');
		await later();
		await userEvent.keyboard('{Control>}a{/Control}One{Tab}two');
		await later(400);
		expect(page.items()[0].name).toBe('One');
	});
});

describe('rows with an automatic height', () => {
	it('do not overlap after a different page', async () => {
		const page = await open(
			rows(60, (i) => ({ name: i % 3 ? 'one line' : 'a name with many words in three lines' })),
			['pagination'],
			{ defaultPageSize: 25, rowHeight: 'auto' }
		);
		for (const next of [2, 3, 1]) {
			page.grid.pagination.setPage(next);
			await later();
			expect(page.gaps().filter((gap) => Math.abs(gap) > 1)).toEqual([]);
		}
	});

	it('do not overlap after a change to a fixed height', async () => {
		const page = await open(rows(60), [], { __live: { rowHeight: 'auto' } });
		page.root.scrollTop = 300;
		await later();
		page.props({ rowHeight: 24 });
		await later();
		expect(page.gaps().filter((gap) => Math.abs(gap) > 1)).toEqual([]);
		expect(page.body()[3].offsetHeight).toBe(24);
	});
});

describe('totals and changes in place', () => {
	it('gives the total of all rows after a transaction, without groups', async () => {
		const page = await open(rows(3), ['grouping', 'transactions'], { grandTotal: 'bottom' });
		page.grid.transactions.push({ update: [row(1, { total: 100 })] });
		page.grid.transactions.flush();
		await later();
		expect(page.text()).toContain('Total 105');
	});

	it('shows the parts of a total in a tree from the first paint', async () => {
		const page = await open(
			[row(1), row(2, { total: 30, parent: 1 }), row(3, { total: 70 })],
			['tree', 'showingValues'],
			{ defaultShownValues: { total: 'percentOfTotal' } }
		);
		const cells = page.body().map((r) => r.querySelector('[data-column=total]')!.textContent);
		expect(cells).toEqual(['30.0%', '30.0%', '70.0%']);
	});
});

describe('the order of the rows', () => {
	it('is the same in a sorted tree after rows go away and from the start', async () => {
		const first = rows(60, (i) => ({
			total: i % 3 ? 0 : 60 - i,
			parent: i > 5 && i % 2 ? i - 4 : null
		}));
		const init = { defaultSortDescriptor: { column: 'double', direction: 'ascending' } };
		const page = await open(first, ['tree'], init);
		const next = first.filter((r) => r.id % 5);
		page.set(next);
		await later();
		const keys = page.keys();
		page.close();
		expect(keys).toEqual((await open(next, ['tree'], init)).keys());
	});

	it('sorts groups inside the sections, and the sections stay', async () => {
		const page = await open(
			[
				row(1, { section: true, name: 'First' }),
				row(2, { country: 'AR', total: 5 }),
				row(3, { country: 'BR', total: 9 }),
				row(4, { section: true, name: 'Second' }),
				row(5, { country: 'CL', total: 1 })
			],
			['grouping', 'sections'],
			{ defaultGroupBy: ['country'] }
		);
		page.grid.setSort({ column: 'total', direction: 'descending' });
		await later();
		expect(page.keys().filter((key: unknown) => typeof key === 'number')).toEqual([1, 3, 2, 4, 5]);
	});
});

describe('pages', () => {
	it('starts at the page of the application when the size is automatic', async () => {
		const page = await open(rows(60), ['pagination'], {
			defaultPage: 3,
			defaultPageSize: 'auto'
		});
		expect(page.grid.pagination.page).toBe(3);
	});

	it('goes to the first page when the groups change', async () => {
		const page = await open(rows(120), ['pagination', 'grouping'], {
			defaultPage: 3,
			defaultPageSize: 25
		});
		expect(page.grid.pagination.page).toBe(3);
		page.grid.expansion.setGroupBy(['country']);
		await later();
		expect(page.grid.pagination.page).toBe(1);
	});

	it('keeps the first row of the page when the application changes the size', async () => {
		const page = await open(rows(120), ['pagination'], {
			defaultPage: 3,
			__live: { pageSize: 25 }
		});
		expect(page.grid.pagination.from).toBe(51);
		page.props({ pageSize: 10 });
		await later();
		expect(page.grid.pagination.from).toBe(51);
	});
});

describe('the focus', () => {
	it('has a place in the grid after a sort moves a row with a different kind of cells', async () => {
		const page = await open(
			rows(12, (i) => ({ parent: i % 3 ? i - (i % 3) + 1 : null, total: 40 - i })),
			['tree', 'detail', 'numbers'],
			{ detailHeight: 60, defaultDetailKeys: [1, 5, 9] }
		);
		page.grid.focus(3, 'total');
		await later();
		(document.activeElement as HTMLElement).blur();
		page.grid.setSort({ column: 'total', direction: 'ascending' });
		await later();
		expect(page.tabStops()).toHaveLength(1);
	});

	it('goes to the cell of a total that has no checkbox', async () => {
		const page = await open(rows(4), ['grouping', 'checks'], {
			defaultGroupBy: ['country'],
			groupTotals: 'bottom'
		});
		const last = page.grid.count - 1;
		page.grid.focus(last - 1, 'sel');
		await userEvent.keyboard('{ArrowDown}');
		expect(page.root.contains(document.activeElement)).toBe(true);
		expect(document.activeElement!.closest('[role=row]')!.getAttribute('aria-rowindex')).toBe(
			String(last + 2)
		);
	});
});

describe('a grid as tall as its rows', () => {
	it('gets smaller after a group closes', async () => {
		const page = await open(rows(10), ['grouping'], {
			defaultGroupBy: ['country'],
			__live: { fit: true }
		});
		const open10 = page.root.offsetHeight;
		page.grid.expansion.collapseAll();
		await later();
		expect(page.root.offsetHeight).toBe(open10 - 10 * 32);
	});
});

describe('a cell with no value', () => {
	it('stays without a value after a copy goes back into it', async () => {
		const page = await open(
			rows(3, () => ({ country: null })),
			['editing', 'ranges']
		);
		page.grid.ranges.select([
			{ anchor: { key: 1, column: 'country' }, focus: { key: 3, column: 'country' } }
		]);
		const change = await page.grid.ranges.paste(page.grid.ranges.copy());
		await change.saved;
		expect(page.items().map((r) => r.country)).toEqual([null, null, null]);
	});
});

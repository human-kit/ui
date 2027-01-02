// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { filtering } from './filter/index.js';
import { headerGroups } from './header-groups/index.js';
import { rowNumbers } from './row-numbers/index.js';
import { renderToString } from './ssr.js';

const data = Array.from({ length: 100_000 }, (_, i) => ({ id: i + 1 }));
const html = (options: object) =>
	renderToString({
		data,
		columns: [{ id: 'id', accessorKey: 'id' }],
		label: 'Rows',
		...options
	} as Parameters<typeof renderToString>[0]);

describe('the room that the HTML of the server keeps', () => {
	it('is as high as the groups of titles and the filter row', () => {
		const columnGroups = [{ id: 'a', columns: [{ id: 'b', columns: ['id'] }] }];
		const body = html({ headerGroups, columnGroups, filtering, filterDisplay: 'row' });
		const head = body.slice(body.indexOf('hkg-first-head'), body.indexOf('hkg-first-body'));
		const heights = [...head.matchAll(/style="display:flex;height:(\d+)px/g)].map((m) => +m[1]);
		expect(heights).toEqual([32, 32, 32, 36]);
		expect(html({ filtering })).toContain('class="hkg-first-head">');
	});

	it('is as wide as the number of the last row', () => {
		expect(html({ columns: [rowNumbers({ locale: 'en-US' })] })).toContain('flex:0 0 83px');
	});
});

describe('the checkbox of the header in the HTML of the server', () => {
	const rows = [{ id: 1 }, { id: 2 }];
	const header = (selectedKeys: number[]) => {
		const columns = [{ id: 'pick', kind: 'selection' }, { id: 'id' }];
		const body = html({ data: rows, columns, selectionMode: 'multiple', selectedKeys });
		return /class="hkg-first-cb"( data-on="\w+")?/.exec(body)?.[1]?.trim();
	};

	it('tells that no row, some rows or all the rows are selected', () => {
		expect([header([]), header([2]), header([1, 2])]).toEqual([
			undefined,
			'data-on="mixed"',
			'data-on="true"'
		]);
	});
});

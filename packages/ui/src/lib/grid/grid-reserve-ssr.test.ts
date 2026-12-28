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
		expect(html({ headerGroups, columnGroups, filtering, filterDisplay: 'row' })).toContain(
			'class="hkg-head" style="padding:64px 0 36px"'
		);
		expect(html({ filtering })).toContain('class="hkg-head">');
	});

	it('is as wide as the number of the last row', () => {
		expect(html({ columns: [rowNumbers({ locale: 'en-US' })] })).toContain('flex:0 0 83px');
	});
});

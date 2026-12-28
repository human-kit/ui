// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import Handle from './grid-handle-test.svelte';
import { gridFor } from './handle.svelte.js';
import { LINK, type HandleLink } from './link.js';

describe('Grid handle SSR', () => {
	it('takes the columns as the second argument when there are no modules', () => {
		const columns = [{ accessorKey: 'id' as const }];
		const rows = [{ id: 1 }];
		const columnsOf = (grid: object) => (grid as { [LINK]: HandleLink })[LINK].columns();
		for (const given of [columns, () => columns])
			expect(columnsOf(gridFor(rows, given))).toBe(columns);
		expect(columnsOf(gridFor(rows))).toBeUndefined();
	});

	it('has its values and renders the rows of the handle on the server', () => {
		const { body } = render(Handle, { props: { setup: 'ssr' } });
		expect(body).toContain('false 120 - 0 1/3/120 false - - -');
		expect(body).toContain('role="treegrid"');
		expect(body).toContain('Client 1<');
	});
});

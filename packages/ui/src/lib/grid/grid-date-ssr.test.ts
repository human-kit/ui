// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { renderToString } from './ssr.js';

describe('Grid server HTML', () => {
	it('writes a date with no format as the mounted grid does', () => {
		const day = new Date(2025, 0, 5);
		const html = renderToString({
			data: [{ id: 1, day }],
			columns: [{ id: 'day', accessorKey: 'day' }],
			locale: 'en-US',
			label: 'Days'
		});

		expect(html).toContain(`>${day.toLocaleDateString('en-US')}<`);
		expect(html).not.toContain(String(day));
	});
});

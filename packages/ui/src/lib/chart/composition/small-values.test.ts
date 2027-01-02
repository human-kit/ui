import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { names } from '../../test-utils/chart.js';
import MarkTest from './mark-test.svelte';

describe('Marks with their own texts: small values', () => {
	it.each(['Waffle', 'Funnel'] as const)('a small part of a %s is not 0%', async (mark) => {
		await render(MarkTest, {
			mark,
			scales: { x: 'band' as const },
			root: {
				data: [
					{ k: 'a', v: 100_000 },
					{ k: 'b', v: 40 }
				],
				x: 'k',
				y: 'v'
			},
			width: 200,
			height: 200
		});
		expect(names()[1]).toBe('b, 40, 0.04%');
	});

	it('a small value of a cell is not 0', async () => {
		const value = { a: 1000, b: 0.0004, c: 0.1 + 0.2 - 0.3 };
		const data = Object.keys(value).map((k) => ({ k, v: 'row' }));
		await render(MarkTest, {
			mark: 'Cell' as const,
			markProps: { data, value: (row: { k: keyof typeof value }) => value[row.k] },
			scales: { x: 'band' as const, y: 'band' as const },
			root: { data, x: 'k', y: 'v' },
			width: 200,
			height: 200
		});
		expect(names().map((name) => name!.split(', ').pop())).toEqual(['1,000', '0.0004', '0']);
	});
});

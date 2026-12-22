import { describe, expect, it } from 'vitest';
import { layoutColumns, layoutLanes, overlap } from './lanes.js';

const at = (start: number, end: number) => ({ start, end });

describe('layoutColumns', () => {
	it('gives the full width to bars that touch', () => {
		expect(layoutColumns([at(0, 60), at(60, 120)])).toEqual([
			{ column: 0, span: 1, columns: 1 },
			{ column: 0, span: 1, columns: 1 }
		]);
	});

	it('puts overlapping bars side by side, in the order of the input', () => {
		const slots = layoutColumns([at(30, 90), at(0, 60)]);
		expect(slots.map((slot) => slot.column)).toEqual([1, 0]);
		expect(slots.every((slot) => slot.columns === 2)).toBe(true);
	});

	it('widens a bar over the free columns after it', () => {
		// The last one has the second and the third column for itself.
		const slots = layoutColumns([at(0, 100), at(0, 30), at(0, 30), at(40, 100)]);
		expect(slots[3]).toEqual({ column: 1, span: 2, columns: 3 });
	});

	it('never puts two bars at the same place', () => {
		let seed = 7;
		const random = (max: number) => (seed = (seed * 16807) % 2147483647) % max;
		for (let round = 0; round < 50; round++) {
			const items = Array.from({ length: 30 }, () => {
				const start = random(1000);
				return at(start, start + 15 + random(200));
			});
			const slots = layoutColumns(items);
			items.forEach((a, i) =>
				items.forEach((b, j) => {
					if (i >= j || !overlap(a, b)) return;
					const [x, y] = [slots[i], slots[j]];
					expect(x.columns).toBe(y.columns);
					expect(x.column + x.span <= y.column || y.column + y.span <= x.column).toBe(true);
				})
			);
		}
	});

	it('has nothing to do for no bars', () => {
		expect(layoutColumns([])).toEqual([]);
	});
});

describe('layoutLanes', () => {
	it('gives the first lane with room', () => {
		expect(layoutLanes([at(0, 5), at(1, 2), at(5, 7), at(2, 3), at(1, 6)])).toEqual([
			0, 1, 0, 1, 2
		]);
	});
});

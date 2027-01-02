import { describe, expect, it, vi } from 'vitest';
import { areaPath, layout, layoutPath, linePath } from './path.js';
import { groupRows, isValue } from './series.js';

describe('isValue', () => {
	it('accepts categories, finite numbers and valid dates', () => {
		expect([isValue('a'), isValue(''), isValue(0), isValue(new Date(0))]).toEqual([
			true,
			true,
			true,
			true
		]);
	});

	it('rejects values without a position', () => {
		const values = [null, undefined, NaN, Infinity, true, new Date('x'), {}];
		expect(values.map(isValue)).toEqual(values.map(() => false));
	});
});

describe('groupRows', () => {
	type Row = { t: number; v: number | null; s: string };
	const rows: Row[] = [
		{ t: 1, v: 1, s: 'a' },
		{ t: 2, v: null, s: 'a' },
		{ t: 2, v: 5, s: 'b' },
		{ t: 3, v: 3, s: 'a' },
		{ t: 4, v: 4, s: 'a' }
	];

	it('gives a row without a value no point, and breaks the series after it', () => {
		const [a, b] = groupRows(rows, 't', 'v', 's');
		expect(a.points.map((p) => p.index)).toEqual([0, 3, 4]);
		expect(a.breaks).toEqual([1]);
		expect(b.breaks).toEqual([]);
	});

	it('does not break a series before its first point or after its last point', () => {
		const edges: Row[] = [
			{ t: 1, v: null, s: 'a' },
			{ t: 2, v: 2, s: 'a' },
			{ t: 3, v: 3, s: 'a' },
			{ t: 4, v: null, s: 'a' }
		];
		expect(groupRows(edges, 't', 'v', 's')[0].breaks).toEqual([]);
	});

	it('uses the row index as the key without a key channel', () => {
		const [a, b] = groupRows(rows, 't', 'v', 's');
		expect(a.points.map((p) => p.key)).toEqual([0, 3, 4]);
		expect(b.points.map((p) => p.key)).toEqual([2]);
	});

	it('reads the key channel, and uses the row index for a series with two equal keys', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const same: Row[] = [
			{ t: 1, v: 1, s: 'a' },
			{ t: 1, v: 2, s: 'a' },
			{ t: 1, v: 3, s: 'b' }
		];
		const [a, b] = groupRows(same, 't', 'v', 's', '', (row) => row.v! * 10);
		expect(a.points.map((p) => p.key)).toEqual([10, 20]);
		expect(b.points.map((p) => p.key)).toEqual([30]);
		expect(warn).not.toHaveBeenCalled();

		const [c, d] = groupRows(same, 't', 'v', 's', '', 't');
		expect(c.points.map((p) => p.key)).toEqual([0, 1]);
		expect(d.points.map((p) => p.key)).toEqual([1]);
		expect(warn).toHaveBeenCalledOnce();

		// A date is its time, thus two equal dates are the same key.
		const dates = [{ t: new Date(5), v: 1 }];
		expect(groupRows(dates, 'v', 'v', undefined, '', 't')[0].points[0].key).toBe(5);
		warn.mockRestore();
	});
});

describe('paths', () => {
	const points: [number, number][] = [
		[0, 0],
		[1, 1],
		[2, 2],
		[3, 3]
	];

	it('starts a new line at each break', () => {
		expect(linePath(points, [2])).toBe('M0,0L1,1M2,2L3,3');
	});

	it('closes an area for each part between the breaks', () => {
		const bottom = points.map(([x]): [number, number] => [x, 9]);
		expect(areaPath(points, bottom, [2])).toBe('M0,0L1,1L1,9L0,9ZM2,2L3,3L3,9L2,9Z');
		expect(areaPath([], [])).toBe('');
	});

	it('breaks a long line at each of its many gaps, without a search for each point', () => {
		const rows = Array.from({ length: 300_000 }, (_, x) => ({ x, y: x % 3 === 2 ? null : x % 7 }));
		const [{ points, breaks }] = groupRows(rows, 'x', 'y', undefined);
		expect(breaks).toHaveLength(99_999);
		const places = layout(points.length, (i) => [+points[i].x, +points[i].y]);
		const start = performance.now();
		const d = layoutPath(places, breaks);
		// A search in the breaks for each point takes more than a second.
		expect(performance.now() - start).toBeLessThan(500);
		expect(d.match(/M/g)).toHaveLength(100_000);
		expect(d.slice(0, 33)).toBe('M0,0L1,1M3,3L4,4M6,6L7,0M9,2L10,3');
	});
});

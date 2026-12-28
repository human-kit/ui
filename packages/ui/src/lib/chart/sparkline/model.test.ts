import { describe, expect, it } from 'vitest';
import { sparklineDomain } from './domain.js';
import { numbers, parts, paths, stats } from './model.js';
import type { SparklineShape } from './types.js';
import { describe as text, messagesFor } from './view.js';

const draw = (values: (number | null)[], shape: SparklineShape = {}) =>
	paths(values, stats(values), shape);
const plain = (value: number) => String(value);

describe('Sparkline data', () => {
	it('makes a gap of each value that is not a finite number', () => {
		expect(numbers([1, null, undefined, NaN, Infinity, 0], undefined)).toEqual([
			1,
			null,
			null,
			null,
			null,
			0
		]);
		expect(numbers(null, undefined)).toEqual([]);
	});

	it('reads objects with a field or with a function', () => {
		const points = [{ v: 1 }, { v: null }, { v: 3 }];
		expect(numbers(points, 'v')).toEqual([1, null, 3]);
		expect(numbers(points, (p, i) => (p.v ?? 0) + i)).toEqual([1, 1, 5]);
	});

	it('finds the first, last, smallest and largest points around the gaps', () => {
		expect(stats([null, 4, 9, null, 1, 1, null])).toMatchObject({
			count: 4,
			missing: 3,
			first: 1,
			last: 5,
			min: 4,
			max: 2
		});
		expect(stats([null])).toMatchObject({ count: 0, first: -1, last: -1, min: -1, max: -1 });
	});

	it('gets the trend from all the points, not from the two ends', () => {
		expect(stats([1, 2, 3, 4]).trend).toBe('up');
		expect(stats([4, 3, 2, 1]).trend).toBe('down');
		expect(stats([5, 5, 5]).trend).toBe('flat');
		expect(stats([3, 5, 3, 5, 3]).trend).toBe('flat');
		expect(stats([5, 1, 2, 3, 4, 5.1]).trend).toBe('up');
		expect(stats([5]).trend).toBe('flat');
	});

	it('gets one domain for many series', () => {
		expect(
			sparklineDomain([
				[3, null],
				[-1, 8]
			])
		).toEqual([-1, 8]);
		expect(sparklineDomain([[{ v: 2 }], null, [{ v: 7 }]], 'v')).toEqual([2, 7]);
		expect(sparklineDomain([[null], []])).toBeUndefined();
	});
});

describe('Sparkline geometry', () => {
	it('draws the line path of the chart, and breaks it at a gap', () => {
		expect(draw([0, 10, null, 5, 10]).line).toBe('M0,100L25,0M75,50L100,0');
		expect(draw([null, 0, 10, null]).line).toBe('M33.33,100L66.67,0');
	});

	it('draws a dot for a point between two gaps', () => {
		expect(draw([0, null, 10, null, 0]).lone).toBe('M0,100h0M50,0h0M100,100h0');
		// A segment has no dot.
		expect(draw([0, 10, null, 5]).lone).toBe('M100,50h0');
		expect(draw([0, 10, 5]).lone).toBe('');
		expect(draw([null, null]).lone).toBe('');
		expect(draw([0, null, 10], { type: 'area' }).lone).toBe('M0,100h0M100,0h0');
	});

	it('puts a series of one value in the middle', () => {
		expect(draw([7, 7, 7]).line).toBe('M0,50L50,50L100,50');
		expect(draw([7]).lone).toBe('M50,50h0');
	});

	it('uses the domain of `yScale`, and keeps the values in it', () => {
		expect(draw([5, 50, -5], { yScale: { domain: [0, 10] } }).line).toBe('M0,50L50,0L100,100');
		// As in the chart, a reversed domain turns the axis around.
		expect(draw([0, 10], { yScale: { domain: [10, 0] } }).line).toBe('M0,0L100,100');
	});

	it('closes each part of an area on zero, or on the edge nearest to it', () => {
		expect(draw([0, 10, null, 10, 10], { type: 'area' }).area).toBe(
			'M0,100L25,0L25,100L0,100ZM75,0L100,0L100,100L75,100Z'
		);
		expect(draw([5, 10], { type: 'area' }).area).toBe('M0,100L100,0L100,100L0,100Z');
	});

	it('starts columns at zero, and puts the negative ones in their own path', () => {
		expect(draw([10, -10], { type: 'column' })).toEqual({
			bar: 'M5,0h40v50h-40Z',
			negative: 'M55,50h40v50h-40Z'
		});
		expect(draw([10, 20], { type: 'column' }).bar).toBe('M5,50h40v50h-40ZM55,0h40v100h-40Z');
		// A column of zero has no height, and a gap has no column.
		expect(draw([0, 5, null], { type: 'column' }).bar).toContain('v0h');
	});

	it('keeps the column and the bar of the smallest value of a domain in view', () => {
		const yScale = { domain: [10, 20] as [number, number] };
		expect(draw([10, 20], { type: 'column', yScale }).bar).toBe('M5,95h40v5h-40ZM55,0h40v100h-40Z');
		expect(draw([10, 20], { type: 'bar', yScale }).bar).toBe('M0,5h2v40h-2ZM0,55h100v40h-100Z');
	});

	it('draws horizontal bars, one below the other', () => {
		expect(draw([5, 10], { type: 'bar' }).bar).toBe('M0,5h50v40h-50ZM0,55h100v40h-100Z');
	});

	it('gives each column of a win and loss the same height', () => {
		const d = draw([9, -1, 0, null], { type: 'win-loss' });
		expect(d.bar).toBe('M2.5,4h20v46h-20Z');
		expect(d.negative).toBe('M27.5,50h20v46h-20Z');
		expect(d.tie).toBe('M52.5,44h20v12h-20Z');
	});

	it('compares a win and loss with the value of the base', () => {
		const d = draw([9, 11], { type: 'win-loss', baseline: 10 });
		expect(d.bar).toContain('M55');
		expect(d.negative).toContain('M5');
	});

	it('keeps the base and the band in the view, and starts the columns at the base', () => {
		expect(draw([4, 6], { baseline: true }).rule).toBe('M0,100H100');
		expect(draw([4, 6], { band: [0, 3] }).band).toBe('M0,100H100V50H0Z');
		const d = draw([4, 6], { type: 'column', baseline: 5 });
		expect([d.negative, d.bar]).toEqual(['M5,50h40v50h-40Z', 'M55,0h40v50h-40Z']);
	});

	it('marks points with a dot on a line, and with their column on columns', () => {
		const d = draw([2, 9, 1, 4], { markers: ['first', 'last', 'min', 'max'] });
		expect([d.first, d.last, d.min, d.max]).toEqual([
			'M0,87.5h0',
			'M100,62.5h0',
			'M66.67,100h0',
			'M33.33,0h0'
		]);
		const columns = draw([2, 9], { type: 'column', markers: ['max'] });
		expect(columns.bar).toContain(columns.max!);
	});

	it('gets its parts from the options, not from the data', () => {
		expect(parts({})).toEqual(['line', 'lone']);
		expect(parts({ type: 'area', band: [0, 1], baseline: 0, markers: ['max'] })).toEqual([
			'band',
			'area',
			'rule',
			'line',
			'lone',
			'max'
		]);
		expect(parts({ type: 'column' })).toEqual(['bar', 'negative']);
		expect(parts({ type: 'win-loss', band: [0, 1] })).toEqual(['bar', 'negative', 'tie']);
	});
});

describe('Sparkline texts', () => {
	const summary = (values: (number | null)[], locale?: string, shape: SparklineShape = {}) =>
		text(values, stats(values), shape, plain, messagesFor(locale, undefined));

	it('gives the summary in English and in Spanish', () => {
		expect(summary([3, 1, null, 9])).toBe(
			'First 3, last 9, minimum 1, maximum 9, trend up, 1 missing'
		);
		expect(summary([9, 3], 'es-AR')).toBe(
			'Primero 9, último 3, mínimo 3, máximo 9, tendencia a la baja'
		);
		expect(summary([], 'es')).toBe('Sin datos');
		expect(summary([null])).toBe('No data');
	});

	it('counts wins, losses and ties', () => {
		expect(summary([1, 1, -1, 0], 'en', { type: 'win-loss' })).toBe(
			'2 wins, 1 loss, 1 tie, last tie'
		);
		expect(summary([1, -1], 'es', { type: 'win-loss' })).toBe(
			'1 victoria, 1 derrota, último resultado: derrota'
		);
	});

	it('takes texts of your own', () => {
		expect(messagesFor('es', { empty: 'Nada' })).toMatchObject({
			empty: 'Nada',
			gap: 'Sin valor'
		});
	});
});

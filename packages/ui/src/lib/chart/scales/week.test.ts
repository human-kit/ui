import { describe, expect, it } from 'vitest';
import { scaleWeek } from './week.js';

const weeks = (first: string, count: number) =>
	Array.from({ length: count }, (_, i) =>
		new Date(Date.parse(first) + i * 7 * 864e5).toISOString().slice(0, 10)
	);

describe('scaleWeek', () => {
	it('has a tick at the first week of each month, with the name of the month', () => {
		const categories = weeks('2026-01-05', 14);
		const scale = scaleWeek([0, 1], [0, 140], { categories, padding: 0 });
		const label = scale.tickFormat(10, 'en-US');
		expect(scale.ticks(10).map((i) => [categories[i], label(i)])).toEqual([
			['2026-01-05', 'Jan'],
			['2026-02-02', 'Feb'],
			['2026-03-02', 'Mar'],
			['2026-04-06', 'Apr']
		]);
		expect(scale.bandwidth).toBe(10);
		expect(scale(1)).toBe(15);
	});

	it('leaves out the first month when the next name is near', () => {
		const scale = scaleWeek([0, 1], [0, 100], { categories: weeks('2026-01-26', 6) });
		expect(scale.ticks(9)).toEqual([1, 5]);
	});

	it('writes a week in full, and works without weeks', () => {
		const scale = scaleWeek([0, 1], [0, 100], { categories: ['2026-01-05'] });
		expect(scale.valueFormat([], 'en-US')(0)).toBe('Jan 5, 2026');
		expect(scaleWeek([0, 1], [0, 100]).ticks(4)).toEqual([]);
		expect(scaleWeek([0, 1], [0, 100]).valueFormat([], 'en-US')(0)).toBe('');
	});
});

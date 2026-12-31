import { describe, expect, it } from 'vitest';
import { random } from '../../test-utils/chart.js';
import { density, type DensityPoint } from './density.js';

const rows = (...values: (number | null)[]) => values.map((v) => ({ v, team: 'a' }));
/** The area below a curve, with the rule of the trapezoids. */
const area = (points: DensityPoint[]) =>
	points.slice(1).reduce((sum, p, i) => {
		return sum + ((p.density + points[i].density) / 2) * (p.value - points[i].value);
	}, 0);

describe('density', () => {
	it('is the normal curve for one value', () => {
		const out = density(rows(10), { value: 'v', bandwidth: 2, domain: [4, 16], count: 7 });
		expect(out.map((p) => p.value)).toEqual([4, 6, 8, 10, 12, 14, 16]);
		const peak = 1 / (2 * Math.sqrt(2 * Math.PI));
		expect(out[3].density).toBeCloseTo(peak, 12);
		// One bandwidth from the middle, the normal curve has the factor e^-0.5.
		expect(out[4].density).toBeCloseTo(peak * Math.exp(-0.5), 12);
		expect(out[2].density).toBeCloseTo(out[4].density, 12);
	});

	it('has an area of 1 for each group, for all data', () => {
		const next = random(14);
		for (let run = 0; run < 40; run++) {
			const scale = 10 ** Math.floor(next() * 8 - 4);
			const data = Array.from({ length: 5 + Math.floor(next() * 200) }, () => ({
				v: (next() + next() - 0.5) * scale,
				team: next() < 0.5 ? 'a' : 'b'
			}));
			const out = density(data, { value: 'v', by: 'team', count: 400 });
			for (const team of new Set(data.map((row) => row.team))) {
				const curve = out.filter((p) => p.group === team);
				expect(curve).toHaveLength(400);
				expect(area(curve)).toBeCloseTo(1, 2);
				expect(curve.every((p) => p.density >= 0)).toBe(true);
			}
		}
	});

	it('has the same positions for each group', () => {
		const data = [
			{ v: 1, team: 'a' },
			{ v: 100, team: 'b' }
		];
		const out = density(data, { value: 'v', by: 'team', count: 5 });
		expect(out.slice(0, 5).map((p) => p.value)).toEqual(out.slice(5).map((p) => p.value));
	});

	it('handles no values, equal values, zeros and missing values', () => {
		expect(density(rows(), { value: 'v' })).toEqual([]);
		expect(density(rows(null, NaN, Infinity), { value: 'v' })).toEqual([]);
		for (const data of [rows(5, 5, 5), rows(0, 0), rows(1, null, 2)]) {
			const out = density(data, { value: 'v', count: 300 });
			expect(out.every((p) => Number.isFinite(p.density) && Number.isFinite(p.value))).toBe(true);
			expect(area(out)).toBeCloseTo(1, 2);
		}
	});
});

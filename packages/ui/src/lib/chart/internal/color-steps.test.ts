import { describe, expect, it } from 'vitest';
import { random } from '../../test-utils/chart.js';
import { colorSteps } from './color-steps.js';

const labels = (...args: Parameters<typeof colorSteps>) =>
	colorSteps(...args)
		.legend(String)
		.map((step) => step.label);

describe('the steps of the colors of a mark', () => {
	it('puts the limits at round numbers in the domain', () => {
		expect(labels([8, 61], 5, [8, 20.5, 61])).toEqual([
			'8 – 20',
			'20 – 30',
			'30 – 40',
			'40 – 50',
			'50 – 61'
		]);
		expect(labels([0.12, 0.87], 5, [0.12, 0.87])).toEqual([
			'0.12 – 0.3',
			'0.3 – 0.45',
			'0.45 – 0.6',
			'0.6 – 0.75',
			'0.75 – 0.87'
		]);
	});

	it('gives each whole number one step', () => {
		expect(labels([8, 61], 5, [8, 61])).toEqual([
			'8 – 19',
			'20 – 29',
			'30 – 39',
			'40 – 49',
			'50 – 61'
		]);
		expect(labels([0, 37], 5, [1, 37])).toEqual([
			'0 – 7',
			'8 – 15',
			'16 – 23',
			'24 – 31',
			'32 – 37'
		]);
		expect(labels([0, 100], [10, 50], [3])).toEqual(['0 – 9', '10 – 49', '50 – 100']);
	});

	it('makes no more steps than there are whole numbers', () => {
		expect(labels([1, 3], 5, [1, 2, 3])).toEqual(['1', '2', '3']);
		expect(labels([0, 8], 5, [0, 8])).toEqual(['0 – 1', '2 – 3', '4', '5 – 6', '7 – 8']);
		expect(labels([7, 7], 5, [7])).toEqual(['7']);
	});

	it('has the same limits on the two sides of zero', () => {
		const limits = (end: number, steps: number, value: number) =>
			colorSteps([-end, end], steps, [value])
				.colors.steps.slice(1)
				.map((step) => step.from);
		expect(limits(100, 5, 0.5)).toEqual([-60, -20, 20, 60]);
		expect(limits(30, 5, 3)).toEqual([-15, -5, 5, 15]);
		expect(limits(10, 5, 3)).toEqual([-6, -2, 2, 6]);
		expect(limits(0.7, 4, 0.5)).toEqual([-0.3, 0, 0.3]);
	});

	it('goes down with a domain in the reverse order', () => {
		expect(labels([100, 0], 4, [3])).toEqual(['100 – 76', '75 – 51', '50 – 26', '25 – 0']);
	});

	it('gives a step in the legend the color of a value in it', () => {
		const { colors, legend } = colorSteps([1, 3], 5, [1, 2, 3]);
		expect(legend(String).map((step) => step.value)).toEqual([1, 2, 3].map(colors));
	});

	it('puts each value in the step of the legend that has it', () => {
		const next = random(11);
		for (let run = 0; run < 300; run++) {
			const whole = next() < 0.5;
			const size = 10 ** Math.floor(next() * 6 - 2);
			const value = () => {
				const v = (next() * 2 - 0.5) * size;
				return whole ? Math.round(v) : v;
			};
			const values = Array.from({ length: 30 }, value);
			const domain = [Math.min(...values), Math.max(...values)] as const;
			const count = 1 + Math.floor(next() * 9);
			const { colors, legend } = colorSteps(
				next() < 0.2 ? [domain[1], domain[0]] : domain,
				count,
				values
			);
			const steps = legend(String);
			expect(steps.length).toBeLessThanOrEqual(count);
			if (!whole && domain[0] < domain[1]) expect(steps).toHaveLength(count);
			for (const v of values) {
				const { from, to } = steps[colors.step(v)];
				expect(v).toBeGreaterThanOrEqual(Math.min(from, to));
				expect(v).toBeLessThanOrEqual(Math.max(from, to));
			}
		}
	});
});

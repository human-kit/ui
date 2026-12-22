import { describe, expect, it } from 'vitest';
import { random } from '../../test-utils/chart.js';
import { streamLayout } from './stream.js';

describe('streamLayout', () => {
	it('puts the first series at the top, and the middle at zero', () => {
		expect(
			streamLayout(
				[
					[1, 2],
					[3, 4]
				],
				'center'
			)
		).toEqual([
			[
				[1, 2],
				[1, 3]
			],
			[
				[-2, 1],
				[-3, 1]
			]
		]);
	});

	it('keeps one layer that grows in the middle with wiggle', () => {
		// The middle of one layer has no slope: each side takes half of the change.
		const [layer] = streamLayout([[2, 4, 10]], 'wiggle');
		const middles = layer.map(([a, b]) => (a + b) / 2);
		expect(middles[1]).toBeCloseTo(middles[0], 9);
		expect(middles[2]).toBeCloseTo(middles[0], 9);
	});

	it.each(['center', 'wiggle'] as const)(
		'has the thickness of the values and no space between the layers with %s, for all data',
		(offset) => {
			const next = random(6);
			for (let run = 0; run < 50; run++) {
				const [series, places] = [1 + Math.floor(next() * 6), 1 + Math.floor(next() * 12)];
				const values = Array.from({ length: series }, () =>
					Array.from({ length: places }, () => (next() < 0.2 ? 0 : next() * 100))
				);
				const layers = streamLayout(values, offset);
				layers.forEach((layer, s) =>
					layer.forEach(([a, b], j) => {
						expect(b - a).toBeCloseTo(values[s][j], 6);
						if (s) expect(b).toBeCloseTo(layers[s - 1][j][0], 6);
					})
				);
				const all = layers.flat(2);
				expect(Math.max(...all) + Math.min(...all)).toBeCloseTo(0, 6);
			}
		}
	);

	it('has smaller slopes with wiggle than with center, for all data', () => {
		const next = random(16);
		// The slopes that the wiggle makes small: the middles of the layers, by thickness.
		const slopes = (layers: number[][][], values: number[][]) =>
			layers.reduce(
				(sum, layer, s) =>
					sum +
					layer.slice(1).reduce((part, [a, b], j) => {
						const change = (a + b - layer[j][0] - layer[j][1]) / 2;
						return part + values[s][j + 1] * change ** 2;
					}, 0),
				0
			);
		for (let run = 0; run < 30; run++) {
			const values = Array.from({ length: 4 }, () => Array.from({ length: 8 }, () => next() * 50));
			const [wiggle, center] = (['wiggle', 'center'] as const).map((offset) =>
				slopes(streamLayout(values, offset), values)
			);
			expect(wiggle).toBeLessThanOrEqual(center + 1e-6);
		}
	});

	it('takes no series, and places without a value', () => {
		expect(streamLayout([], 'wiggle')).toEqual([]);
		expect(streamLayout([[0, 0]], 'wiggle')).toEqual([
			[
				[0, 0],
				[0, 0]
			]
		]);
	});
});

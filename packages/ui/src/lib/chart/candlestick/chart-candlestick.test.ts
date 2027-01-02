import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { axeViolations } from '../../test-utils/axe.js';
import {
	broken,
	focusedName,
	hydration,
	names,
	points,
	random,
	shapes,
	table,
	texts
} from '../../test-utils/chart.js';
import { scaleTime } from '../scales/time.js';
import CandlestickTest from './candlestick-test.svelte';

describe('Chart.Candlestick geometry', () => {
	it('draws a body between open and close, with lines to high and low', async () => {
		// The domain is 0 to 100 on 100 pixels. A band is 100 pixels, thus a candle is 40 × 0.5.
		await render(CandlestickTest, { candle: { size: 0.5 } });
		expect(shapes()).toEqual([
			'M50,20V40M40,40H60V80H40ZM50,80V100',
			'M150,0V40M140,40H160V50H140ZM150,50V60',
			'M250,50V50M240,50H260V50H240ZM250,50V50'
		]);
		expect(points().map((p) => p.getAttribute('data-direction'))).toEqual(['up', 'down', 'same']);
	});

	it('draws one line with two ticks for the ohlc shape', async () => {
		await render(CandlestickTest, { candle: { size: 0.5, shape: 'ohlc' } });
		expect(shapes()[0]).toBe('M50,20V100M40,80H50M50,40H60');
		expect(document.querySelector('[data-mark="candlestick"]')!.getAttribute('fill')).toBe('none');
	});

	it('takes the width from the smallest distance between two candles without bands', async () => {
		const at = (day: number) => ({ day, open: 1, high: 2, low: 0, close: 1 });
		await render(CandlestickTest, { data: [at(0), at(1), at(10)], candle: { size: 1 } });
		// The distance between 0 and 1 is 30 of 300 pixels.
		expect(shapes()[1]).toContain('M15,50H45V');
	});

	it('extends the domain to high and low, and not only to close', async () => {
		const data = [{ day: 'Mon', open: 5, high: 90, low: -90, close: 6 }];
		await render(CandlestickTest, { data });
		const [, top, bottom] = shapes()[0]
			.match(/^M[\d.]+,([\d.]+)V.*V([\d.]+)$/)!
			.map(Number);
		expect(top).toBeGreaterThanOrEqual(0);
		expect(bottom).toBeLessThanOrEqual(100);
		expect(bottom - top).toBeGreaterThan(80);
	});

	it('stays in a domain from the consumer', async () => {
		await render(CandlestickTest, { root: { yScale: { domain: [30, 55] } } });
		for (const d of shapes()) {
			for (const [, y] of d.matchAll(/V(-?[\d.]+)/g)) {
				expect(+y).toBeGreaterThanOrEqual(0);
				expect(+y).toBeLessThanOrEqual(100);
			}
		}
	});

	it('puts the body between high and low, for all data', async () => {
		const next = random(3);
		const data = Array.from({ length: 80 }, (_, day) => {
			const [low, a, b, high] = Array.from({ length: 4 }, () => next() * 100).sort((x, y) => x - y);
			return next() < 0.5
				? { day, open: a, high, low, close: b }
				: { day, open: b, high, low, close: a };
		});
		await render(CandlestickTest, { data, root: { yScale: { domain: [0, 100] } } });
		shapes().forEach((d, i) => {
			const y = d
				.match(/^M[^,]+,([\d.]+)V([\d.]+)M.*V([\d.]+)H.*V([\d.]+)$/)!
				.slice(1)
				.map(Number);
			const { open, high, low, close } = data[i];
			const expected = [high, Math.max(open, close), Math.min(open, close), low];
			y.forEach((value, j) => expect(value).toBeCloseTo(100 - expected[j], 1));
		});
	});
});

describe('Chart.Candlestick data', () => {
	const full = { open: 1, high: 2, low: 0, close: 1 };
	it.each([
		['no rows', [], 0],
		['one row', [{ day: 'a', ...full }], 1],
		['one row without bands', [{ day: 5, ...full }], 1],
		[
			'rows without one of the values',
			[
				{ day: 'a', ...full, open: null },
				{ day: 'b', ...full, high: NaN },
				{ day: 'c', ...full, low: undefined },
				{ day: 'd', ...full, close: null },
				{ day: 'e', ...full }
			],
			1
		],
		['zeros', [{ day: 'a', open: 0, high: 0, low: 0, close: 0 }], 1],
		['negative values', [{ day: 'a', open: -1, high: -1, low: -5, close: -4 }], 1],
		['huge values', [{ day: 'a', open: 1, high: 1e300, low: -1e300, close: 2 }], 1],
		[
			'duplicates',
			[
				{ day: 1, ...full },
				{ day: 1, ...full }
			],
			2
		]
	])('draws %s', async (_name, data, count) => {
		for (const shape of ['candle', 'ohlc'] as const) {
			const screen = await render(CandlestickTest, { data, candle: { shape } });
			expect(points()).toHaveLength(count);
			expect(broken()).toEqual([]);
			screen.unmount();
		}
	});

	it.each([0, 1, 16])('has no broken geometry at %d pixels', async (size) => {
		await render(CandlestickTest, { width: size, height: size, root: { margin: undefined } });
		expect(broken()).toEqual([]);
	});

	it('draws dates on a time scale, also over a change of daylight saving time', async () => {
		const data = Array.from({ length: 40 }, (_, i) => ({ day: new Date(2026, 2, 1 + i), ...full }));
		await render(CandlestickTest, { data, root: { xScale: { type: scaleTime } } });
		expect(broken()).toEqual([]);
		expect(names()[0]).toBe('Mar 1, 2026, Open 1, High 2, Low 0, Close 1');
	});

	it('draws 1,000 candles, one element for each', async () => {
		const data = Array.from({ length: 1000 }, (_, day) => ({ day, ...full }));
		await render(CandlestickTest, { data });
		expect(document.querySelectorAll('[data-mark="candlestick"] path')).toHaveLength(1000);
		expect(broken()).toEqual([]);
	});

	it('updates with the data', async () => {
		const screen = await render(CandlestickTest);
		await screen.rerender({ data: [{ day: 'Thu', open: 0, high: 100, low: 0, close: 100 }] });
		expect(names()).toEqual(['Thu, Open 0, High 100, Low 0, Close 100']);
	});
});

describe('Chart.Candlestick with the keyboard and the other parts', () => {
	it('moves in time with the arrow keys', async () => {
		await render(CandlestickTest);
		points()[0].focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(focusedName()).toBe('Tue, Open 60, High 100, Low 40, Close 50');
		await userEvent.keyboard('{End}{ArrowRight}');
		expect(focusedName()).toBe('Wed, Open 50, High 50, Low 50, Close 50');
	});

	it('has one column for each value, with the names from the consumer', async () => {
		await render(CandlestickTest, {
			candle: { valueLabels: { open: 'Apertura', close: 'Cierre' } },
			root: { xLabel: 'Day' }
		});
		expect(table().slice(0, 2)).toEqual([
			['Day', 'Apertura', 'High', 'Low', 'Cierre'],
			['Mon', '20', '80', '0', '60']
		]);
		expect(names()[0]).toBe('Day Mon, Apertura 20, High 80, Low 0, Cierre 60');
	});

	it('shows the four values in the tooltip', async () => {
		await render(CandlestickTest);
		await userEvent.hover(document.querySelector('svg')!, { position: { x: 150, y: 45 } });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['Tue']);
		expect(texts('[data-tooltip-value]')).toEqual(['Open 60', 'High 100', 'Low 40', 'Close 50']);
	});

	it('shows two series in the names and the legend', async () => {
		const row = { day: 'Mon', open: 1, high: 2, low: 0, close: 1 };
		await render(CandlestickTest, {
			data: [
				{ ...row, fund: 'A' },
				{ ...row, fund: 'B' }
			],
			candle: { series: 'fund' }
		});
		expect(texts('[data-legend] li')).toEqual(['A', 'B']);
		expect(names()[1]).toBe('Mon, B, Open 1, High 2, Low 0, Close 1');
	});

	it('has no accessibility violation', async () => {
		await render(CandlestickTest);
		expect(await axeViolations()).toBe('');
	});

	it('hydrates the server markup without a warning', async () => {
		const result = await hydration(
			'src/lib/chart/candlestick/candlestick-test.svelte',
			CandlestickTest
		);
		expect(result.warnings).toEqual([]);
		expect(result.kept).toBe(true);
		expect(result.difference).toBe('');
	}, 120_000);
});

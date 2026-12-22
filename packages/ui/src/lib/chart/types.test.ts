import { describe, expect, it } from 'vitest';
import { bin } from './transforms/bin.js';
import { calendarDays } from './transforms/calendar.js';
import { density } from './transforms/density.js';
import { boxes } from './transforms/quartiles.js';
import { waterfall } from './transforms/waterfall.js';
import type {
	ChartBarProps,
	ChartBoxProps,
	ChartBubbleProps,
	ChartCandlestickProps,
	ChartCellProps,
	ChartDotProps,
	ChartFunnelProps,
	ChartIntervalProps,
	ChartLineProps,
	ChartRadarProps,
	ChartSankeyProps,
	ChartChordProps,
	ChartSpanProps,
	ChartTreemapProps
} from './types.js';

// The checks are in the types: `pnpm check` fails when an `@ts-expect-error` has no error.
type Sale = { month: number; revenue: number; cost: number };
const sales: Sale[] = [];

describe('mark channels', () => {
	it('accepts a mark without data and without channels', () => {
		const line: ChartLineProps<Sale> = { r: 2 };
		expect(line.r).toBe(2);
	});

	it('checks the channels of a mark against its own data', () => {
		const line: ChartLineProps<Sale> = { data: sales, y: 'cost', x: (row) => row.month };
		// @ts-expect-error the field is not in the rows
		const wrong: ChartLineProps<Sale> = { data: sales, y: 'typo' };
		expect([line.y, wrong.y]).toEqual(['cost', 'typo']);
	});

	it('rejects a channel on a mark without data', () => {
		// @ts-expect-error a mark without data cannot check a field name
		const line: ChartLineProps<Sale> = { y: 'cost' };
		// @ts-expect-error the same rule for bars
		const bar: ChartBarProps<Sale> = { series: 'cost', layout: 'stacked' };
		expect([line.y, bar.series]).toEqual(['cost', 'cost']);
	});

	it('checks the channels and the shape of a dot mark', () => {
		const dot: ChartDotProps<Sale> = { data: sales, x: 'cost', y: 'revenue', symbol: 'cross' };
		// @ts-expect-error the shape is not one of the shapes
		const wrong: ChartDotProps<Sale> = { symbol: 'star' };
		expect([dot.symbol, wrong.symbol]).toEqual(['cross', 'star']);
	});
});

describe('marks with a value channel', () => {
	it('checks the channels against the rows', () => {
		const cell: ChartCellProps<Sale> = { data: sales, value: 'cost' };
		// @ts-expect-error the field is not in the rows
		const wrongCell: ChartCellProps<Sale> = { data: sales, value: 'typo' };
		const span: ChartSpanProps<Sale> = { data: sales, start: 'cost', end: (row) => row.revenue };
		// @ts-expect-error the field is not in the rows
		const wrongSpan: ChartSpanProps<Sale> = { data: sales, start: 'cost', end: 'typo' };
		const interval: ChartIntervalProps<Sale> = {
			data: sales,
			low: 'cost',
			high: 'revenue',
			label: 'Range'
		};
		const price = { data: sales, open: 'cost', high: 'revenue', low: 'cost' } as const;
		const candle: ChartCandlestickProps<Sale> = price;
		// @ts-expect-error the shape is not one of the shapes
		const wrongCandle: ChartCandlestickProps<Sale> = { ...price, shape: 'box' };
		expect([cell.value, wrongCell.value, wrongSpan.end]).toEqual(['cost', 'typo', 'typo']);
		expect([typeof span.end, interval.label]).toEqual(['function', 'Range']);
		expect([candle.shape, wrongCandle.shape]).toEqual([undefined, 'box']);
	});

	it('needs the data, and a name for an interval', () => {
		// @ts-expect-error a mark without data cannot check a field name
		const cell: ChartCellProps<Sale> = { value: 'cost' };
		// @ts-expect-error the two values of an interval need a name
		const interval: ChartIntervalProps<Sale> = { data: sales, low: 'cost', high: 'revenue' };
		expect([cell.value, interval.low]).toEqual(['cost', 'cost']);
	});
});

describe('marks with their own layout', () => {
	it('check the channels of a hierarchy and of a flow', () => {
		type Node = { id: string; up: string; size: number };
		const nodes: Node[] = [];
		const tree: ChartTreemapProps<Node> = { data: nodes, key: 'id', parent: 'up', value: 'size' };
		const wrongTree: ChartTreemapProps<Node> = {
			data: nodes,
			key: 'id',
			parent: 'up',
			// @ts-expect-error the value of a node is a number
			value: 'up'
		};
		const flow: ChartSankeyProps<Node> = { data: nodes, source: 'id', target: 'up', value: 'size' };
		// @ts-expect-error a link needs its two nodes
		const wrongFlow: ChartSankeyProps<Node> = { data: nodes, source: 'id', value: 'size' };
		expect([tree.value, wrongTree.value]).toEqual(['size', 'up']);
		const wrongChord: ChartChordProps<Node> = {
			data: nodes,
			source: 'id',
			target: 'up',
			// @ts-expect-error the amount of a link is a number
			value: 'up'
		};
		expect(wrongChord.value).toBe('up');
		expect([flow.target, wrongFlow.source]).toEqual(['up', 'id']);
	});

	it('check the other channels', () => {
		const bubble: ChartBubbleProps<Sale> = { data: sales, size: 'cost' };
		// @ts-expect-error the field is not in the rows
		const wrongBubble: ChartBubbleProps<Sale> = { data: sales, size: 'typo' };
		// The marks on the data of the root need no props.
		const radar: ChartRadarProps<Sale> = {};
		const funnel: ChartFunnelProps<Sale> = { shape: 'bar' };
		// @ts-expect-error a field name needs the rows
		const wrongFunnel: ChartFunnelProps<Sale> = { y: 'cost' };
		expect([bubble.size, wrongBubble.size, wrongFunnel.y]).toEqual(['cost', 'typo', 'cost']);
		expect([radar.r, funnel.shape]).toEqual([undefined, 'bar']);
	});

	it('take the rows that a transform makes', () => {
		const summary = boxes(sales, { value: 'cost', by: (row: Sale) => `${row.month}` });
		const box: ChartBoxProps<(typeof summary)[number]> = { data: summary };
		// @ts-expect-error a row without the five numbers is not a box
		const wrongBox: ChartBoxProps<Sale> = { data: sales };
		const curve = density(sales, { value: 'cost' });
		expect([box.data, wrongBox.data, curve]).toEqual([[], [], []]);
	});
});

describe('transforms', () => {
	it('keep the type of the rows', () => {
		const bins = bin([{ month: 1, revenue: 2, cost: 3 }], { value: 'cost' });
		const cost: number = bins[0].rows[0].cost;
		const [step] = waterfall([{ month: 1, revenue: 2, cost: 3 }], { value: 'cost' });
		const month: number = step.month;
		// @ts-expect-error the field is not in the rows
		const wrong = bin(sales, { value: 'typo' });
		// @ts-expect-error the field is not in the rows
		const wrongStep = waterfall(sales, { value: 'typo' });
		expect([cost, month, step.end]).toEqual([3, 1, 3]);
		expect([wrong, wrongStep]).toEqual([[], []]);
		expect(typeof calendarDays).toBe('function');
	});
});

import { describe, expect, it } from 'vitest';
import { parseTsv } from './delimited.js';
import { createEditor } from './edit.js';
import { makeRows, random } from './random.test.fixtures.js';
import {
	copyRange,
	fillSeries,
	forEachCell,
	isSelected,
	moveCell,
	selectCell,
	selectedAreas,
	summarizeRange,
	type Selection
} from './range.js';

const cell = (row: number, column: number) => ({ row, column });
const size = { rows: 6, columns: 4 };
const corners = (selection: Selection) =>
	selection.ranges.map(({ anchor: a, focus: f }) => [a.row, a.column, f.row, f.column]);

describe('selection', () => {
	it('selects with shift and ctrl', () => {
		let s = selectCell({ ranges: [] }, cell(1, 1));
		s = selectCell(s, cell(3, 2), { shift: true });
		expect(corners(s)).toEqual([[1, 1, 3, 2]]);
		s = selectCell(s, cell(0, 0), { ctrl: true });
		s = selectCell(s, cell(2, 0), { ctrl: true, shift: true });
		expect(corners(s)).toEqual([
			[1, 1, 3, 2],
			[0, 0, 2, 0]
		]);
		s = selectCell(s, cell(5, 3), { ctrl: true });
		s = selectCell(s, cell(5, 3), { ctrl: true });
		expect(corners(s)).toHaveLength(2);
		expect(isSelected(s, cell(2, 2))).toBe(true);
		expect(isSelected(s, cell(3, 0))).toBe(false);
		expect(corners(selectCell(s, cell(4, 1), { shift: true }))).toEqual([[0, 0, 4, 1]]);
	});

	it('moves and extends with the arrows', () => {
		let s = selectCell({ ranges: [] }, cell(1, 1));
		s = moveCell(s, 'down', size, { extend: true });
		s = moveCell(s, 'right', size, { extend: true, step: 9 });
		expect(corners(s)).toEqual([[1, 1, 2, 3]]);
		s = moveCell(s, 'up', size);
		expect(corners(s)).toEqual([[0, 1, 0, 1]]);
		expect(corners(moveCell(s, 'up', size))).toEqual([[0, 1, 0, 1]]);
		expect(corners(moveCell(s, 'down', size, { jump: true }))).toEqual([[5, 1, 5, 1]]);
		// Data in rows 0 to 2 and in row 4.
		const isEmpty = (row: number) => row === 3 || row === 5;
		const down = (from: Selection) => moveCell(from, 'down', size, { jump: true, isEmpty });
		const a = down(s);
		const b = down(a);
		expect([a, b, down(b)].map((x) => x.ranges[0].focus.row)).toEqual([2, 4, 5]);
	});

	it('gives the union of the ranges once, like a simple version', () => {
		const r = random(5);
		for (let run = 0; run < 200; run++) {
			const corner = () => cell(r.int(8), r.int(8));
			const selection = {
				ranges: Array.from({ length: r.int(5) }, () => ({ anchor: corner(), focus: corner() }))
			};
			const expected: string[] = [];
			for (let row = 0; row < 8; row++)
				for (let column = 0; column < 8; column++)
					if (isSelected(selection, cell(row, column))) expected.push(`${row},${column}`);
			const visited: string[] = [];
			forEachCell(selection, (row, column) => visited.push(`${row},${column}`));
			expect(visited).toEqual(expected);
			const area = selectedAreas(selection).reduce(
				(n, a) => n + (a.bottom - a.top + 1) * (a.right - a.left + 1),
				0
			);
			expect(area).toBe(expected.length);
		}
	});
});

describe('copyRange', () => {
	const items = [
		{ id: 1, name: 'a\tb', total: 1234.5, at: new Date(2024, 0, 5, 9, 5) },
		{ id: 2, name: '=x', total: null, at: new Date(2024, 0, 6) }
	];
	const columns = [
		'name',
		{ field: 'total', header: 'Total', format: (v: number) => `$${v}` },
		'at'
	] as const;
	const all: Selection = { ranges: [{ anchor: cell(0, 0), focus: cell(2, 2) }] };
	const view = { rows: [0, -1, 1], columns };

	it('copies the texts of the grid or the values', () => {
		const formatted = parseTsv(copyRange(items, all, { ...view, header: true }));
		expect(formatted).toEqual([
			['name', 'Total', 'at'],
			['a\tb', '$1234.5', items[0].at.toISOString()],
			['=x', '', items[1].at.toISOString()]
		]);
		expect(parseTsv(copyRange(items, all, { ...view, values: 'raw', locale: 'es-AR' }))).toEqual([
			['a\tb', '1234,5', '2024-01-05 09:05'],
			['=x', '', '2024-01-06']
		]);
		expect(copyRange(items, all, { ...view, escapeFormulas: true })).toContain("'=x");
		const two: Selection = {
			ranges: [
				{ anchor: cell(0, 0), focus: cell(0, 0) },
				{ anchor: cell(2, 1), focus: cell(2, 1) }
			]
		};
		expect(parseTsv(copyRange(items, two, view))).toEqual([
			['a\tb', ''],
			['', '']
		]);
	});

	it('pastes back the raw text of each type', async () => {
		for (const locale of ['en-US', 'es-AR', 'de-DE', 'ar-EG']) {
			const rows = makeRows(3, 40).map((row) => ({ ...row, name: row.name || 'x' }));
			const fields = ['name', 'qty', 'price', 'day', 'at', 'big', 'ok'] as const;
			const whole = { ranges: [{ anchor: cell(0, 0), focus: cell(39, 6) }] };
			const text = copyRange(rows, whole, { columns: fields, values: 'raw', locale });
			const blank: typeof rows = rows.map((row) => ({
				...row,
				name: 'y',
				qty: 99,
				price: 99,
				big: BigInt(99)
			}));
			let result: unknown[] = blank;
			const editor = createEditor(blank, {
				columns: {
					name: true,
					qty: { type: 'number', empty: null },
					price: { type: 'number', empty: null },
					day: { type: 'date', empty: null },
					at: { type: 'date', empty: null },
					big: { type: 'bigint', empty: null },
					ok: { type: 'boolean', empty: null }
				},
				locale,
				onEdit(edits) {
					result = blank.map((row) => {
						const found = edits.find((e) => e.key === row.id);
						return found ? { ...row, ...found.changes } : row;
					});
				}
			});
			const pasted = await editor.paste(
				{ columns: fields },
				parseTsv(text),
				whole.ranges[0] && {
					top: 0,
					left: 0,
					bottom: 39,
					right: 6
				}
			);
			expect(pasted.skipped, locale).toEqual([]);
			expect(result, locale).toEqual(rows);
		}
	});
});

describe('summarizeRange', () => {
	it('agrees with a simple version', () => {
		const r = random(9);
		const items = makeRows(4, 60);
		const columns = ['name', 'qty', 'price', 'big', 'ok'] as const;
		for (let run = 0; run < 100; run++) {
			const rows = items.map((_, i) => (r.chance(0.1) ? -1 : i));
			const corner = () => cell(r.int(60), r.int(5));
			const selection = {
				ranges: Array.from({ length: 1 + r.int(3) }, () => ({ anchor: corner(), focus: corner() }))
			};
			const values: unknown[] = [];
			forEachCell(selection, (row, column) => {
				if (rows[row] >= 0) values.push(items[rows[row]][columns[column]]);
			});
			const numbers = values
				.filter((v) => typeof v === 'number' || typeof v === 'bigint')
				.map(Number);
			const sum = numbers.reduce((a, b) => a + b, 0);
			const summary = summarizeRange(items, selection, { rows, columns });
			expect(summary).toEqual({
				count: values.filter((v) => v !== null && v !== '').length,
				numbers: numbers.length,
				sum: expect.closeTo(sum, 6),
				avg: numbers.length ? expect.closeTo(sum / numbers.length, 6) : null,
				min: numbers.length ? Math.min(...numbers) : null,
				max: numbers.length ? Math.max(...numbers) : null
			});
		}
	});
});

describe('fillSeries', () => {
	const utc = (text: string) => new Date(`${text}Z`);

	it('continues numbers with one step', () => {
		expect(fillSeries([1, 2, 3], 3)).toEqual([4, 5, 6]);
		expect(fillSeries([0.1, 0.2], 2)).toEqual([0.3, 0.4]);
		expect(fillSeries([10, 8], 2)).toEqual([6, 4]);
		expect(fillSeries([5], 3)).toEqual([5, 5, 5]);
		expect(fillSeries([1, 2, 4], 4)).toEqual([1, 2, 4, 1]);
		expect(fillSeries([1, 2, 3], 3, { reverse: true })).toEqual([0, -1, -2]);
		expect(fillSeries([BigInt(2), BigInt(4)], 2)).toEqual([BigInt(6), BigInt(8)]);
	});

	it('continues dates by days, months or time', () => {
		const zone = { timeZone: 'utc' } as const;
		expect(fillSeries([utc('2024-02-28T00:00:00')], 2, zone)).toEqual([
			utc('2024-02-29T00:00:00'),
			utc('2024-03-01T00:00:00')
		]);
		expect(fillSeries(['2024-01-31', '2024-02-29'], 2)).toEqual(['2024-03-31', '2024-04-30']);
		expect(fillSeries(['2024-01-15', '2024-03-15'], 2)).toEqual(['2024-05-15', '2024-07-15']);
		expect(fillSeries(['2024-01-01', '2024-01-08'], 1)).toEqual(['2024-01-15']);
		expect(fillSeries(['2024-03-05'], 2, { reverse: true })).toEqual(['2024-03-04', '2024-03-03']);
		expect(fillSeries([utc('2024-01-01T10:00:00'), utc('2024-01-01T12:00:00')], 1, zone)).toEqual([
			utc('2024-01-01T14:00:00')
		]);
		const local = fillSeries([new Date(2024, 2, 9, 12)], 2);
		expect(local).toEqual([new Date(2024, 2, 10, 12), new Date(2024, 2, 11, 12)]);
	});

	it('repeats texts and other values', () => {
		expect(fillSeries(['a', 'b'], 5)).toEqual(['a', 'b', 'a', 'b', 'a']);
		expect(fillSeries(['a', 'b'], 3, { reverse: true })).toEqual(['b', 'a', 'b']);
		expect(fillSeries([true, null], 3)).toEqual([true, null, true]);
		expect(fillSeries([], 3)).toEqual([]);
	});
});

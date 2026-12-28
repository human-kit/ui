import { describe, expect, it } from 'vitest';
import { parseDelimited, parseTsv, serializeTsv, toCsv, toTsv } from './delimited.js';
import { random } from './random.test.fixtures.js';

describe('parseTsv', () => {
	it('reads the text that a spreadsheet puts in the clipboard', () => {
		const text = 'a\tb\tc\r\n"line 1\nline 2"\t"tab\there"\t"say ""hi"""\r\n\t\t\r\n';
		expect(parseTsv(text)).toEqual([
			['a', 'b', 'c'],
			['line 1\nline 2', 'tab\there', 'say "hi"'],
			['', '', '']
		]);
	});

	it('keeps quotes that do not surround a cell', () => {
		expect(parseTsv('5" pipe\t"a"b\t"open')).toEqual([['5" pipe', '"a"b', '"open']]);
		expect(parseTsv('""\t""""')).toEqual([['', '"']]);
	});

	it('reads each kind of line break', () => {
		expect(parseTsv('a\nb\rc\r\nd')).toEqual([['a'], ['b'], ['c'], ['d']]);
		expect(parseTsv('')).toEqual([]);
		expect(parseTsv('a\t')).toEqual([['a', '']]);
		expect(parseTsv('a\n\nb')).toEqual([['a'], [''], ['b']]);
		expect(parseDelimited('\ufeffa;"b;c"', ';')).toEqual([['a', 'b;c']]);
	});

	it('reads back each text that `serializeTsv` writes', () => {
		const r = random(51);
		const parts = ['a', 'é', ' ', '"', '""', '\t', '\n', '\r\n', '\r', ',', '=', ''];
		for (let run = 0; run < 3000; run++) {
			const rows = Array.from({ length: 1 + r.int(4) }, () =>
				Array.from({ length: 1 + r.int(4) }, () =>
					Array.from({ length: r.int(4) }, () => r.pick(parts)).join('')
				)
			);
			const lineBreak = r.pick(['\n', '\r\n'] as const);
			expect(parseTsv(serializeTsv(rows, { lineBreak })), JSON.stringify(rows)).toEqual(rows);
		}
		expect(parseTsv(serializeTsv([]))).toEqual([]);
	});
});

describe('toCsv', () => {
	const rows = [
		{
			name: '=HYPERLINK("x")',
			amount: -5,
			note: 'a,b',
			at: new Date(Date.UTC(2024, 0, 2)),
			tags: ['x', 'y'],
			empty: null as string | null
		}
	];

	it('writes the headers and the values, with quotes where they are necessary', () => {
		expect(toCsv(rows)).toBe(
			'name,amount,note,at\r\n"\'=HYPERLINK(""x"")",-5,"a,b",2024-01-02T00:00:00.000Z'
		);
	});

	it('takes columns, a separator, a line break and a mark', () => {
		const text = toCsv(rows, {
			columns: [
				{ field: 'amount', header: 'Amount', format: (v) => `${v.toFixed(2)} €` },
				{ field: 'tags', format: (tags) => tags.join(';') },
				{ header: 'Twice', value: (row) => row.amount * 2 },
				'empty'
			],
			separator: ';',
			lineBreak: '\n',
			bom: true
		});
		expect(text).toBe('\ufeffAmount;tags;Twice;empty\n-5.00 €;"x;y";-10;');
	});

	it('stops formulas in texts and not in numbers', () => {
		const texts = ['=1', '+1', '-1', '@a', '\t1', '\r1', 'a=1', ' =1'];
		const list = texts.map((v) => ({ v }));
		const out = parseDelimited(toCsv(list, { header: false }), ',').map(([cell]) => cell);
		expect(out).toEqual(["'=1", "'+1", "'-1", "'@a", "'\t1", "'\r1", 'a=1', ' =1']);
		expect(toCsv([{ v: -1 }], { header: false })).toBe('-1');
		expect(
			toCsv([{ v: -1 }], { header: false, columns: [{ field: 'v', format: () => '=x' }] })
		).toBe("'=x");
		expect(toCsv(list, { header: false, escapeFormulas: false }).startsWith('=1')).toBe(true);
		expect(toCsv([{ v: 'a' }], { columns: [{ field: 'v', header: '=h' }] })).toBe("'=h\r\na");
	});

	it('gives the clipboard text of the rows without changes to the texts', () => {
		expect(parseTsv(toTsv(rows, { columns: ['name', 'amount'], header: false }))).toEqual([
			['=HYPERLINK("x")', '-5']
		]);
	});
});

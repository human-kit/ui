import { describe, expect, it } from 'vitest';
import { random } from './random.test.fixtures.js';
import {
	readObjects,
	readRecords,
	readXlsx,
	XlsxReadError,
	type ReadOptions
} from './xlsx-read.js';
import { OPENPYXL, OPENPYXL_1904, RESAVED } from './xlsx-read.test.fixtures.js';
import { writeXlsx, xlsxSheet } from './xlsx.js';
import { zip } from './zip.js';

const decode = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

const MAIN = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

const row = (cells: string, line = 1) => `<row r="${line}">${cells}</row>`;
const worksheet = (rows: string) => `<worksheet ${MAIN}><sheetData>${rows}</sheetData></worksheet>`;

/** A small file from the text of its parts. */
function book(sheet: string, parts: Record<string, string> = {}, compress = true) {
	const files: Record<string, string> = {
		'xl/workbook.xml': `<workbook ${MAIN} xmlns:r="${REL}"><sheets><sheet name="S" r:id="rId1"/></sheets></workbook>`,
		'xl/_rels/workbook.xml.rels': `<Relationships><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
		'xl/worksheets/sheet1.xml': sheet,
		...parts
	};
	return zip(
		Object.entries(files).map(([name, text]) => ({ name, chunks: [text] })),
		compress
	);
}

const code = async (bytes: Uint8Array, options?: ReadOptions) => {
	try {
		await readXlsx(bytes, options);
		return 'ok';
	} catch (error) {
		if (error instanceof XlsxReadError) return error.code;
		throw error;
	}
};

const items = [
	{
		name: 'a <b> & "c" _x0041_ 😀',
		total: 1234.5,
		day: '2024-03-05',
		at: new Date(2024, 2, 5, 13, 45, 30),
		ok: true,
		big: BigInt('12345678901234567890'),
		none: null as number | null
	},
	{
		name: ' two\nlines\t',
		total: -0.5,
		day: '1900-01-15',
		at: new Date(1999, 11, 31),
		ok: false,
		big: BigInt(5),
		none: 3 as number | null
	}
];

describe('a file of the writer', () => {
	it.each([true, false])('reads the same values with compression %s', async (compress) => {
		const bytes = await writeXlsx(
			[
				xlsxSheet(items, {
					name: 'One',
					columns: ['name', 'total', { field: 'day', format: 'date' }, 'at', 'ok', 'big', 'none'],
					bottom: [[{ formula: 'SUM(B2:B3)', value: 1234 }, '#x', { formula: 'A2', value: 'a' }]],
					merges: ['A4:B4']
				}),
				xlsxSheet([{ n: 1 }], { name: 'Two' })
			],
			{ compress }
		);
		const { sheets } = await readXlsx(bytes);
		expect(sheets.map((s) => s.name)).toEqual(['One', 'Two']);
		const [one] = sheets;
		expect(one.rows[1]).toEqual([
			items[0].name,
			1234.5,
			new Date(2024, 2, 5),
			items[0].at,
			true,
			'12345678901234567890'
		]);
		expect(one.rows[2]).toEqual([
			items[1].name,
			-0.5,
			new Date(1900, 0, 15),
			items[1].at,
			false,
			5,
			3
		]);
		expect(one.formulas).toEqual(
			new Map([
				['A4', 'SUM(B2:B3)'],
				['C4', 'A2']
			])
		);
		expect(one.rows[3]).toEqual([1234, '#x', 'a']);
		expect(one.merges).toEqual(['A4:B4']);
		expect((await readXlsx(bytes, { sheets: ['Two'] })).sheets).toHaveLength(1);
		expect((await readXlsx(bytes, { sheets: [1] })).sheets[0].rows).toEqual([['n'], [1]]);
	});

	it('reads UTC dates, a Blob and many rows', async () => {
		const rows = Array.from({ length: 5000 }, (_, id) => ({
			id,
			name: `row ${id % 700}`,
			at: new Date(Date.UTC(2024, 0, 1, 0, 0, id))
		}));
		const bytes = await writeXlsx([xlsxSheet(rows, { timeZone: 'utc' })]);
		const { sheets } = await readXlsx(new Blob([bytes]), { timeZone: 'utc' });
		const { rows: records, errors } = readRecords(sheets[0], {
			id: { type: 'number', required: true },
			name: { type: 'string', required: true },
			at: 'date'
		});
		expect(errors).toEqual([]);
		expect(records).toEqual(rows);
	});
});

describe('a file of another program', () => {
	it.each([
		['openpyxl', OPENPYXL],
		['a spreadsheet application', RESAVED]
	])('reads the file of %s', async (_, fixture) => {
		const { sheets } = await readXlsx(decode(fixture));
		expect(sheets.map((s) => [s.name, s.hidden])).toEqual([
			['Orders', false],
			['Hidden', true]
		]);
		const [orders, hidden] = sheets;
		expect(orders.rows[0]).toEqual(['name', 'total', 'day', 'paid', 'at']);
		expect(orders.rows[1].slice(0, 4)).toEqual(['Ana <b> & "c"', 12.5, new Date(2024, 2, 5), true]);
		expect((orders.rows[1][4] as Date).getTime()).toBeCloseTo(
			new Date(2024, 2, 5, 13, 45).getTime(),
			-2
		);
		expect(orders.rows[2].slice(0, 4)).toEqual(['Álvaro 😀', -3, new Date(1900, 0, 15), false]);
		expect(orders.rows[2][4]).toEqual(new Date(1899, 11, 30, 6, 30));
		expect(orders.formulas.get('B4')).toBe('SUM(B2:B3)');
		expect(orders.merges).toEqual(['A7:C7']);
		expect(hidden.rows).toEqual([
			['__proto__', 'constructor', 'name', 'name'],
			[1, 2, 3, 4]
		]);
		const { headers, rows } = readObjects(hidden);
		expect(headers).toEqual(['__proto___', 'constructor_', 'name', 'name (2)']);
		expect(Object.entries(rows[0])).toEqual([
			['__proto___', 1],
			['constructor_', 2],
			['name', 3],
			['name (2)', 4]
		]);
		expect(Object.getPrototypeOf(rows[0])).toBe(Object.prototype);
		expect(({} as Record<string, unknown>).name).toBeUndefined();
	});

	it('reads the calendar of 1904 and a time that passed', async () => {
		const { sheets } = await readXlsx(decode(OPENPYXL_1904));
		expect(sheets[0].rows[1]).toEqual([new Date(2024, 2, 5), 1.5]);
	});

	it('moves the references of a shared formula, and reads rich and phonetic texts', async () => {
		const bytes = await book(
			worksheet(
				row('<c r="A1" t="s"><v>0</v></c><c r="B1"><v>2</v></c>') +
					row(
						'<c r="C2"><f t="shared" si="0" ref="C2:D3">$A1+B$1+SUM(A1:B2)&amp;"A1"+LOG10(1)</f><v>1</v></c>',
						2
					) +
					row('<c r="D3"><f t="shared" si="0"/><v>2</v></c><c t="e"><v>#DIV/0!</v></c>', 3) +
					'<row><c t="inlineStr"><is><r><t>in</t></r><r><t>line</t></r></is></c><c t="str"><f>"x"</f><v>x</v></c><c t="d"><v>2024-01-02</v></c></row>'
			),
			{
				'xl/sharedStrings.xml': `<sst ${MAIN}><si><r><t>ri</t></r><r><t xml:space="preserve">ch </t></r><rPh sb="0" eb="1"><t>no</t></rPh></si></sst>`
			}
		);
		const [sheet] = (await readXlsx(bytes)).sheets;
		expect(sheet.formulas.get('D3')).toBe('$A2+C$1+SUM(B2:C3)&"A1"+LOG10(1)');
		expect(sheet.rows[0]).toEqual(['rich ', 2]);
		expect(sheet.rows[2]).toEqual([null, null, null, 2, { error: '#DIV/0!' }]);
		expect(sheet.rows[3]).toEqual(['inline', 'x', new Date(2024, 0, 2)]);
	});
});

describe('typed records', () => {
	const sheet = {
		rows: [
			['Name', ' TOTAL ', 'When', 'Paid'],
			['a', '12.5', '2024-01-02', 'TRUE'],
			['b', 'x', null, 0],
			[null, null, null, null],
			[null, 3, new Date(0), 'no']
		]
	};

	it('converts each cell and reports the wrong ones', () => {
		const result = readRecords(sheet, {
			name: { type: 'string', header: 'name', required: true },
			total: 'number',
			day: { type: 'date', header: 'when' },
			paid: 'boolean',
			status: { header: 'paid', parse: (v) => (v === 'no' ? undefined : ('known' as const)) },
			other: 'string'
		});
		expect(result.rows).toEqual([
			{
				name: 'a',
				total: 12.5,
				day: new Date(2024, 0, 2),
				paid: true,
				status: 'known',
				other: null
			},
			{ name: 'b', total: null, day: null, paid: false, status: 'known', other: null }
		]);
		expect(result.errors).toEqual([
			{ line: 3, key: 'total', value: 'x' },
			{ line: 5, key: 'name', value: null },
			{ line: 5, key: 'paid', value: 'no' },
			{ line: 5, key: 'status', value: 'no' }
		]);
		expect(result.missing).toEqual(['other']);
	});

	it('gives no record without a required column', () => {
		const result = readRecords(sheet, { id: { type: 'number', required: true } });
		expect(result).toEqual({ rows: [], errors: [], missing: ['id'] });
	});
});

describe('input that nobody checked', () => {
	const small = () => book(worksheet(row('<c r="A1"><v>1</v></c>')));

	it('rejects what is not a workbook', async () => {
		expect(await code(new Uint8Array(0))).toBe('not-xlsx');
		expect(await code(new TextEncoder().encode('a,b,c\n'.repeat(20)))).toBe('not-xlsx');
		expect(await code(await zip([{ name: 'a.txt', chunks: ['a'] }]))).toBe('not-xlsx');
		expect(await code(Uint8Array.of(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1))).toBe(
			'encrypted'
		);
		const bytes = await small();
		expect(await code(bytes.subarray(0, bytes.length - 5))).toBe('not-xlsx');
		expect(await code(bytes.subarray(40))).not.toBe('ok');
	});

	it('limits the growth, the size and the number of files and cells', async () => {
		const bomb = await book(
			worksheet(row('<c r="A1" t="str"><v>1</v></c>') + '<x/>'.repeat(2_000_000))
		);
		expect(bomb.length).toBeLessThan(100_000);
		expect(await code(bomb)).toBe('limit');
		expect(await code(bomb, { limits: { ratio: 1e9 } })).toBe('ok');
		expect(await code(bomb, { limits: { ratio: 1e9, bytes: 1_000_000 } })).toBe('limit');
		expect(await code(await small(), { limits: { entries: 2 } })).toBe('limit');
		const wide = await book(
			worksheet(
				Array.from({ length: 50 }, (_, i) =>
					row(`<c r="XFD${i * 1000 + 1}"><v>1</v></c>`, i * 1000 + 1)
				).join('')
			)
		);
		expect(await code(wide, { limits: { cells: 100_000 } })).toBe('limit');
		const far = await book(worksheet(row('<c r="A1048576"><v>1</v></c>', 1048576)));
		expect(await code(far, { limits: { cells: 1000 } })).toBe('limit');
		const texts = await book(worksheet(''), {
			'xl/sharedStrings.xml': `<sst>${'<si/>'.repeat(2000)}</sst>`
		});
		expect(await code(texts, { limits: { cells: 1000 } })).toBe('limit');
		const long = await book(worksheet(`<c a="${'x'.repeat(2_000_000)}"/>`), {}, false);
		expect(await code(long)).toBe('limit');
	});

	it('reads no document type and no other entity', async () => {
		const laughs = `<?xml version="1.0"?><!DOCTYPE x [<!ENTITY a "aaaaaaaaaa"><!ENTITY b "&a;&a;&a;&a;&a;">]>`;
		const external = `<!DOCTYPE x [<!ENTITY e SYSTEM "file:///etc/passwd">]>`;
		for (const head of [laughs, external]) {
			const bytes = await book(head + worksheet(row('<c r="A1" t="str"><v>&b;&e;</v></c>')));
			expect(await code(bytes)).toBe('damaged');
		}
		for (const entity of ['&b;', '&#xFFFFFFFF;', '&constructor;', '& ']) {
			const bytes = await book(worksheet(row(`<c r="A1" t="str"><v>${entity}</v></c>`)));
			expect(await code(bytes), entity).toBe('damaged');
		}
		const fine = await book(
			worksheet(row('<c r="A1" t="str"><v>&lt;&#65;&#x1F600;<![CDATA[<&>]]><!-- no --></v></c>'))
		);
		expect((await readXlsx(fine)).sheets[0].rows[0]).toEqual(['<A😀<&>']);
	});

	it.each([
		['a shared text that is not there', '<c r="A1" t="s"><v>9</v></c>'],
		['a number that is not one', '<c r="A1"><v>abc</v></c>'],
		['a wrong reference', '<c r="ZZZZ1"><v>1</v></c>'],
		['a tag that is not one', '<c r="A1"<v>1</v></c>']
	])('rejects %s', async (_, cell) => {
		expect(await code(await book(worksheet(row(cell))))).toBe('damaged');
	});

	it('rejects a sheet that is cut or not there', async () => {
		expect(await code(await book(`<worksheet ${MAIN}><sheetData><row r="1"><c r="A`))).toBe(
			'damaged'
		);
		const lost = await book(worksheet(''), {
			'xl/_rels/workbook.xml.rels': `<Relationships><Relationship Id="rId1" Type="${REL}/worksheet" Target="../../../etc/passwd"/></Relationships>`
		});
		expect(await code(lost)).toBe('damaged');
	});

	/** Changes a field of the entry `n` of the central directory. */
	function patch(bytes: Uint8Array, n: number, offset: number, value: number) {
		const out = bytes.slice();
		const view = new DataView(out.buffer);
		let at = view.getUint32(out.length - 6, true);
		for (let i = 0; i < n; i++) at += 46 + view.getUint16(at + 28, true);
		view.setUint32(at + offset, value, true);
		return out;
	}

	it('does not trust the sizes, the checksums or the positions', async () => {
		const bytes = await small();
		// The sheet is the third file.
		expect(await code(patch(bytes, 2, 24, 5))).toBe('damaged');
		expect(await code(patch(bytes, 2, 24, 5000))).toBe('damaged');
		expect(await code(patch(bytes, 2, 16, 1))).toBe('damaged');
		expect(await code(patch(bytes, 2, 20, 0x7fffffff))).toBe('damaged');
		// Two entries with the same bytes.
		expect(await code(patch(bytes, 2, 42, 0))).toBe('damaged');
		expect(await code(patch(bytes, 2, 8, 1))).toBe('encrypted');
	});

	it('gives only its own error for a changed file', async () => {
		const bytes = await writeXlsx([xlsxSheet(items)]);
		const r = random(7);
		for (let i = 0; i < 400; i++) {
			const copy = bytes.slice();
			for (let k = r.int(6); k >= 0; k--) copy[r.int(copy.length)] = r.int(256);
			await code(r.chance(0.2) ? copy.subarray(0, r.int(copy.length)) : copy);
		}
		const sheet = worksheet(row('<c r="A1" t="inlineStr"><is><t>a&amp;b</t></is></c>'));
		for (let i = 0; i < 400; i++) {
			let text = sheet;
			for (let k = r.int(4); k >= 0; k--) {
				const at = r.int(text.length);
				const change = r.pick(['<', '>', '"', '&', ';', '/', '', 'x', '<!', ']]>']);
				text = text.slice(0, at) + change + text.slice(at + r.int(3));
			}
			await code(await book(text, {}, false));
		}
	});
});

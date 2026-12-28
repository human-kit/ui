import { describe, expect, it } from 'vitest';
import { aggregate } from './aggregate.js';
import { groupRows } from './group.js';
import {
	pdfBlob,
	pdfFont,
	PdfFontError,
	pdfStream,
	pdfTable,
	PdfTextError,
	writePdf,
	type PdfTextProblem
} from './pdf.js';
import { fontBook } from './pdf-text.js';
import { readPdf, testFont } from './pdf.test.fixtures.js';

const rows = Array.from({ length: 200 }, (_, id) => ({
	id,
	name: `Item ${id}`,
	total: id * 1000.5,
	day: '2024-03-05'
}));

const read = async (bytes: Promise<Uint8Array>) => readPdf(await bytes);
const types = (node: { type: string; kids: { type: string }[] }) => node.kids.map((k) => k.type);

describe('writePdf', () => {
	for (const compress of [true, false]) {
		it(`writes a file whose objects are at their positions${compress ? '' : ' without compression'}`, async () => {
			const file = await read(
				writePdf([pdfTable(rows, { title: 'Report (1)' })], {
					compress,
					author: 'Ñandú',
					language: 'es-AR',
					created: new Date(Date.UTC(2024, 2, 5, 10, 30)),
					footer: { center: ({ page, pages }) => `${page} of ${pages}` }
				})
			);
			expect(file.pages.length).toBeGreaterThan(3);
			expect(file.catalog).toContain('/Lang (es-AR)');
			expect(file.catalog).toContain('/MarkInfo << /Marked true >>');
			expect(file.catalog).toContain('/DisplayDocTitle true');
			expect(file.info).toContain('/Title (Report \\(1\\))');
			expect(file.info).toContain('/Author <feff00d10061006e006400fa>');
			expect(file.info).toContain('/CreationDate (D:20240305103000Z)');
			file.drawn.forEach((texts, i) => {
				// The header repeats on each page, and the footer counts the pages.
				expect(texts).toEqual(expect.arrayContaining(['id', 'name', 'total', 'day']));
				expect(texts.at(-1)).toBe(`${i + 1} of ${file.pages.length}`);
			});
			const all = file.drawn.flat();
			expect(all.filter((t) => t === 'Report (1)')).toHaveLength(1);
			for (const row of rows) expect(all).toContain(row.name);
			expect(file.checkMarks()).toBe(true);
		});
	}

	it('gives the same file as bytes, as a Blob and as a stream', async () => {
		const tables = () => [pdfTable(rows), pdfTable(rows, { indexes: new Uint32Array([3, 1]) })];
		const bytes = await writePdf(tables());
		const blob = await pdfBlob(tables());
		const stream = new Response(pdfStream(tables()));
		expect(blob.type).toBe('application/pdf');
		expect(new Uint8Array(await blob.arrayBuffer())).toEqual(bytes);
		expect(new Uint8Array(await stream.arrayBuffer())).toEqual(bytes);
	});

	it('stops a stream that the reader cancels', async () => {
		const many = Array.from({ length: 20000 }, (_, id) => ({ id }));
		const reader = pdfStream([pdfTable(many)]).getReader();
		await reader.read();
		await reader.cancel();
	});

	it('tags the table, its header cells and its sections', async () => {
		const file = await read(
			writePdf([pdfTable(rows.slice(0, 2), { title: 'T', bottom: [['Sum', null, 1]] })])
		);
		const document = file.structure();
		expect(types(document)).toEqual(['H1', 'Table']);
		const [head, body, foot] = document.kids[1].kids;
		expect([head.type, body.type, foot.type]).toEqual(['THead', 'TBody', 'TFoot']);
		expect(types(head.kids[0])).toEqual(['TH', 'TH', 'TH', 'TH']);
		expect(head.kids[0].kids[0].body).toContain('/Scope /Column');
		expect(body.kids).toHaveLength(2);
		expect(types(body.kids[0])).toEqual(['TD', 'TD', 'TD', 'TD']);
		file.checkMarks();
	});

	it('leaves out the structure with `tagged: false`', async () => {
		const file = await read(writePdf([pdfTable(rows.slice(0, 2))], { tagged: false }));
		expect(file.catalog).not.toContain('StructTreeRoot');
		expect(file.contents[0]).not.toContain('BDC');
	});

	it('continues the columns that do not fit on the next pages, after the first column', async () => {
		const data = [{ key: 'row one' }];
		const columns = Array.from({ length: 30 }, (_, i) => ({
			header: `Column ${i}`,
			width: 90,
			value: () => `v${i}`
		}));
		const file = await read(writePdf([pdfTable(data, { columns: ['key', ...columns] })]));
		expect(file.pages.length).toBeGreaterThan(1);
		for (const texts of file.drawn) expect(texts).toContain('row one');
		const values = file.drawn.flat().filter((t) => /^v\d+$/.test(t));
		expect(values).toEqual(columns.map((_, i) => `v${i}`));
		const [, body] = file.structure().kids[0].kids;
		expect(body.kids).toHaveLength(1);
		expect(body.kids[0].kids).toHaveLength(31);
		file.checkMarks();
	});

	it('keeps columns on one page when their widths fill it exactly', async () => {
		const room = 595.28 - 72;
		const columns = Array.from({ length: 7 }, (_, i) => ({
			header: `Column ${i}`,
			width: room / 7,
			value: () => `v${i}`
		}));
		const file = await read(writePdf([pdfTable([{}], { columns })]));
		expect(file.pages).toHaveLength(1);
	});

	it('continues a row that is taller than a page', async () => {
		const tall = Array.from({ length: 200 }, (_, i) => `line ${i}`).join('\n');
		const file = await read(writePdf([pdfTable([{ text: tall }])]));
		expect(file.pages.length).toBeGreaterThan(1);
		const lines = file.drawn.flat().filter((t) => t.startsWith('line '));
		expect(lines).toEqual(tall.split('\n'));
		file.checkMarks();
	});

	it('wraps a long text, and cuts it with `wrap: false`', async () => {
		const data = [{ text: 'one two three four five six seven eight nine ten', n: 123456789 }];
		const wrapped = await read(
			writePdf([pdfTable(data, { columns: [{ field: 'text', width: 60 }] })])
		);
		expect(wrapped.drawn[0].slice(1).length).toBeGreaterThan(2);
		expect(wrapped.drawn[0].slice(1).join('')).toBe(data[0].text);
		const cut = await read(
			writePdf([
				pdfTable(data, { columns: [{ field: 'text', width: 60, style: { wrap: false } }] })
			])
		);
		expect(cut.drawn[0]).toHaveLength(2);
		expect(cut.drawn[0][1]).toMatch(/^one two.*…$/);
		// The structure keeps the full text.
		const cell = cut.structure().kids[0].kids[1].kids[0].kids[0];
		expect(cell.body).toContain('/ActualText (one two three four five six seven eight nine ten)');
		// A number never breaks. It gets narrow letters.
		const narrow = await read(writePdf([pdfTable(data, { columns: [{ field: 'n', width: 40 }] })]));
		expect(narrow.drawn[0]).toContain('123456789');
		expect(narrow.contents[0]).toMatch(/\d Tz /);
	});

	it('keeps each line of a wrapped text inside its column', async () => {
		const data = [{ text: `iiiiiiiiii ${'W'.repeat(40)} aa-bb/cc ${'漢字'.repeat(3)}` }];
		const columns = [{ field: 'text' as const, width: 70 }];
		const file = await read(
			writePdf([pdfTable(data, { columns, header: false })], { onTextProblem: () => {} })
		);
		// A column of 70 points has 62 points for the text.
		const book = fontBook(undefined, [], () => {});
		for (const line of file.drawn[0].filter((t) => !t.includes('?')))
			expect((book.width(line.trimEnd(), 0) * 9) / 1000).toBeLessThanOrEqual(62);
		expect(file.drawn[0].join('').startsWith(data[0].text.slice(0, 51))).toBe(true);
	});

	it('formats numbers and dates with the locale', async () => {
		const data = [
			{
				money: 1234.5,
				part: 0.256,
				day: '2024-03-05',
				at: new Date(2024, 2, 5, 14, 30),
				big: BigInt('12345678901234567890'),
				no: Number.NaN
			}
		];
		const file = await read(
			writePdf(
				[
					pdfTable(data, {
						header: false,
						columns: [
							{ field: 'money', format: { currency: 'EUR' } },
							{ field: 'part', format: 'percent' },
							{ field: 'day', format: 'date' },
							{ field: 'at', format: 'datetime' },
							'big',
							'no',
							'day'
						]
					})
				],
				{ locale: 'de-DE' }
			)
		);
		expect(file.drawn[0]).toEqual([
			'1.234,50\u00a0€',
			'25,60\u00a0%',
			'05.03.2024',
			'05.03.2024, 14:30',
			'12345678901234567890',
			'2024-03-05'
		]);
	});

	it('writes groups and totals', async () => {
		const data = [
			{ country: 'AR', total: 1, name: 'a' },
			{ country: 'UY', total: 2, name: 'b' },
			{ country: 'AR', total: 3, name: 'c' }
		];
		const grouping = groupRows(data, ['country']);
		const totals = aggregate(grouping, data, { total: 'sum', n: { fn: 'count' } });
		const file = await read(
			writePdf([
				pdfTable(data, {
					columns: ['name', 'country', { field: 'total', format: (v) => `$${v}` }],
					groups: {
						list: grouping.flatten({ totals: 'bottom', grandTotal: 'bottom' }),
						label: (id) => `Country ${grouping.group(id).value}`,
						totals: (id) => totals.get(id),
						totalLabel: (id) => (id === null ? 'All' : 'Total')
					}
				})
			])
		);
		expect(file.drawn[0]).toEqual([
			...['name', 'country', 'total'],
			'Country AR',
			...['a', 'AR', '$1', 'c', 'AR', '$3', 'Total', '$4'],
			'Country UY',
			...['b', 'UY', '$2', 'Total', '$2', 'All', '$6']
		]);
		const [, body] = file.structure().kids[0].kids;
		expect(types(body.kids[0])).toEqual(['TH']);
		expect(body.kids[0].kids[0].body).toContain('/Scope /Row /ColSpan 3');
		// The label of a total takes the columns without a total.
		expect(body.kids[3].kids[0].body).toContain('/ColSpan 2');
		file.checkMarks();
	});

	/** Groups `G0`, `G1`, and so on, of these sizes. Each row has the name of its group. */
	function grouped(sizes: number[], inner = false) {
		const data = sizes.flatMap((size, g) =>
			Array.from({ length: size }, (_, k) => ({
				outer: `O${Math.floor(g / 3)}`,
				group: `G${g}`,
				name: `G${g}.${k}`,
				total: 1
			}))
		);
		const grouping = groupRows(data, inner ? ['outer', 'group'] : ['group']);
		const totals = aggregate(grouping, data, { total: 'sum' });
		return {
			data,
			columns: ['name' as const, 'total' as const],
			groups: {
				list: grouping.flatten({ totals: 'bottom', grandTotal: 'bottom' }),
				label: (id: number) => String(grouping.group(id).value),
				totals: (id: number) => totals.get(id)
			}
		};
	}
	/** The lines of each page without the names of the columns. A line starts with its text. */
	const linesOf = async (bytes: Promise<Uint8Array>) =>
		(await read(bytes)).drawn.map((texts) => texts.slice(2).filter((t) => !/^\d+$/.test(t)));

	it('keeps totals with two rows of their group, and headings with a row', async () => {
		const sizes = Array.from({ length: 40 }, (_, i) => 1 + ((i * 7) % 5));
		for (const inner of [false, true]) {
			const { data, columns, groups } = grouped(sizes, inner);
			// Each page has room for the longest run of lines that go together.
			for (const height of [200, 220, 260, 330]) {
				const pages = await linesOf(
					writePdf([pdfTable(data, { columns, groups: { ...groups, continued: false } })], {
						pageSize: [200, height]
					})
				);
				expect(pages.length).toBeGreaterThan(3);
				for (const lines of pages) {
					// No heading alone at the bottom.
					expect(lines.at(-1)).not.toMatch(/^[GO]\d+$/);
					lines.forEach((line, i) => {
						const group = /^Total (G\d+)$/.exec(line)?.[1];
						if (!group) return;
						const size = sizes[Number(group.slice(1))];
						const above = lines.slice(0, i).filter((t) => t.startsWith(`${group}.`));
						expect(above.length).toBeGreaterThanOrEqual(Math.min(2, size));
					});
					// The total of all rows does not go alone either.
					if (lines.includes('Total')) expect(lines.some((t) => /^G\d+\./.test(t))).toBe(true);
				}
			}
		}
	});

	it('shows the headings of a group again on the next page', async () => {
		const { data, columns, groups } = grouped([40, 3], true);
		const file = await read(
			writePdf([pdfTable(data, { columns, groups })], { pageSize: [200, 200] })
		);
		expect(file.pages.length).toBeGreaterThan(3);
		const inside = file.drawn.slice(1).filter((texts) => texts[4]?.startsWith('G0.'));
		expect(inside.length).toBeGreaterThan(2);
		for (const texts of inside) expect(texts.slice(2, 4)).toEqual(['O0 (cont.)', 'G0 (cont.)']);
		// A group that starts is not a continuation.
		expect(file.drawn.flat().filter((t) => t === 'G1')).toHaveLength(1);
		expect(file.drawn.flat().filter((t) => t === 'G0')).toHaveLength(1);
		// The structure has each heading one time.
		const [, body] = file.structure().kids[0].kids;
		expect(
			body.kids.filter((row) => row.kids[0].type === 'TH' && row.kids.length === 1)
		).toHaveLength(3);
		file.checkMarks();

		const custom = await linesOf(
			writePdf(
				[
					pdfTable(data, {
						columns,
						groups: { ...groups, continued: (id) => `${groups.label(id)}, more` }
					})
				],
				{ pageSize: [200, 200] }
			)
		);
		expect(custom[1].slice(0, 2)).toEqual(['O0, more', 'G0, more']);
		const off = await linesOf(
			writePdf([pdfTable(data, { columns, groups: { ...groups, continued: false } })], {
				pageSize: [200, 200]
			})
		);
		expect(off.flat().join()).not.toContain('cont.');
	});

	it('says the group in the label of a total, and takes a function', async () => {
		const { data, columns, groups } = grouped([2, 2]);
		const plain = await linesOf(writePdf([pdfTable(data, { columns, groups })]));
		expect(plain[0].filter((t) => t.startsWith('Total'))).toEqual([
			'Total G0',
			'Total G1',
			'Total'
		]);
		const ids: (number | null)[] = [];
		await writePdf([
			pdfTable(data, {
				columns,
				groups: {
					...groups,
					totalLabel: (id) => {
						ids.push(id);
						return 'x';
					}
				}
			})
		]);
		expect(new Set(ids)).toEqual(new Set([0, 1, null]));
	});

	it('keeps the lines of `bottom` with the last two rows', async () => {
		for (let n = 8; n < 30; n++) {
			const pages = await linesOf(
				writePdf(
					[
						pdfTable(
							Array.from({ length: n }, (_, i) => ({ name: `row ${i}`, total: 1 })),
							{ columns: ['name', 'total'], bottom: [['Sum'], ['Tax']] }
						)
					],
					{ pageSize: [200, 200] }
				)
			);
			const last = pages.at(-1)!;
			expect(last.slice(-2)).toEqual(['Sum', 'Tax']);
			expect(last.filter((t) => t.startsWith('row ')).length).toBeGreaterThanOrEqual(2);
		}
	});

	it('merges cells with spans and with ranges', async () => {
		const data = [
			{ a: 'a1', b: 'b1', c: 'c1' },
			{ a: 'a2', b: 'b2', c: 'c2' }
		];
		const file = await read(
			writePdf([
				pdfTable(data, {
					top: [
						[
							{ value: 'Name', rowSpan: 2 },
							{ value: 'Rest', colSpan: 2 }
						]
					],
					bottom: [[{ value: 'End', colSpan: 2 }, 'last']],
					merges: ['A3:A4'],
					borders: 'all'
				})
			])
		);
		// The range keeps the first cell, and the name of column A is under the cell above it.
		expect(file.drawn[0]).toEqual([
			'Name',
			'Rest',
			'b',
			'c',
			'a1',
			'b1',
			'c1',
			'b2',
			'c2',
			'End',
			'last'
		]);
		const [head, body, foot] = file.structure().kids[0].kids;
		expect(head.kids[0].kids[0].body).toContain('/RowSpan 2');
		expect(head.kids[0].kids[1].body).toContain('/ColSpan 2');
		expect(head.kids[1].kids).toHaveLength(2);
		expect(body.kids[0].kids[0].body).toContain('/RowSpan 2');
		expect(body.kids[1].kids).toHaveLength(2);
		expect(foot.kids[0].kids).toHaveLength(2);
	});

	it('refuses ranges, colors and pages that it cannot write', async () => {
		const table = (merges: `${string}:${string}`[]) => pdfTable(rows.slice(0, 2), { merges });
		await expect(writePdf([])).rejects.toThrow('one table');
		expect(() => pdfStream([])).toThrow('one table');
		await expect(writePdf([table(['x:y'])])).rejects.toThrow('Not a range');
		await expect(writePdf([table(['A1:Z1'])])).rejects.toThrow('outside');
		await expect(writePdf([table(['A1:B2', 'B2:C3'])])).rejects.toThrow('same cell');
		await expect(writePdf([pdfTable(rows, { style: { color: 'red' } })])).rejects.toThrow(
			'#RRGGBB'
		);
		await expect(writePdf([pdfTable(rows)], { margin: 500 })).rejects.toThrow('margins');
		await expect(writePdf([pdfTable(rows)], { pageSize: [0, 10] })).rejects.toThrow('page');
	});

	it('writes a page for a table without rows', async () => {
		const empty = await read(writePdf([pdfTable([] as typeof rows)]));
		expect(empty.pages).toHaveLength(1);
		const header = await read(writePdf([pdfTable(rows.slice(0, 0), { columns: ['name'] })]));
		expect(header.drawn[0]).toEqual(['name']);
		header.checkMarks();
	});

	it('refuses a line with more cells than the table has columns', async () => {
		const table = pdfTable(rows.slice(0, 1), { columns: ['name'], bottom: [['a', 'b']] });
		await expect(writePdf([table])).rejects.toThrow('more cells');
	});

	it('writes a page for a table without rows', async () => {
		const empty = await read(writePdf([pdfTable([] as typeof rows)]));
		expect(empty.pages).toHaveLength(1);
		const header = await read(writePdf([pdfTable(rows.slice(0, 0), { columns: ['name'] })]));
		expect(header.drawn[0]).toEqual(['name']);
		header.checkMarks();
	});

	it('refuses a line with more cells than the table has columns', async () => {
		const table = pdfTable(rows.slice(0, 1), { columns: ['name'], bottom: [['a', 'b']] });
		await expect(writePdf([table])).rejects.toThrow('more cells');
	});

	it('takes the size and the orientation of the page', async () => {
		const size = async (options: Parameters<typeof writePdf>[1]) =>
			/\/MediaBox \[([^\]]*)\]/.exec(
				(await read(writePdf([pdfTable(rows.slice(0, 1))], options))).pages[0].body
			)![1];
		expect(await size({})).toBe('0 0 595.28 841.89');
		expect(await size({ pageSize: 'letter', orientation: 'landscape' })).toBe('0 0 792 612');
		expect(await size({ pageSize: [200, 300] })).toBe('0 0 200 300');
	});

	it('puts the next table on the same page with `pageBreak: false`', async () => {
		const small = rows.slice(0, 3);
		const one = await read(
			writePdf([pdfTable(small), pdfTable(small, { title: 'B', pageBreak: false })])
		);
		expect(one.pages).toHaveLength(1);
		const two = await read(writePdf([pdfTable(small), pdfTable(small)]));
		expect(two.pages).toHaveLength(2);
		expect(types(two.structure())).toEqual(['Table', 'Table']);
	});

	it('makes links only for safe protocols', async () => {
		const data = [
			{ url: 'https://example.com/a b?q=ñ&x=(1)' },
			{ url: 'mailto:a@example.com' },
			{ url: 'tel:+5411' },
			{ url: 'javascript:alert(1)' },
			{ url: 'file:///etc/passwd' },
			{ url: 'https://a\nb' }
		];
		const file = await read(
			writePdf([
				pdfTable(data, {
					columns: [
						{ field: 'url', href: (url) => url },
						{ value: () => ({ link: 'data:text/html,x', text: 'data' }) }
					]
				})
			])
		);
		const targets = file.all(/\/Subtype \/Link/).map((o) => /\/URI (\(.*?\)) >>/.exec(o.body)![1]);
		expect(targets).toEqual([
			'(https://example.com/a%20b?q=%C3%B1&x=\\(1\\))',
			'(mailto:a@example.com)',
			'(tel:+5411)'
		]);
		expect(file.drawn[0]).toContain('javascript:alert(1)');
		const [, body] = file.structure().kids[0].kids;
		const link = body.kids[0].kids[0].kids[0];
		expect(link.type).toBe('Link');
		expect(link.body).toContain('/Type /OBJR');
		file.checkMarks();
	});

	it('does not make a link from the data of a field', async () => {
		const data = [{ name: 'x' }];
		Object.assign(data[0], { name: { link: 'https://example.com' } });
		const file = await read(writePdf([pdfTable(data, { columns: ['name'] })]));
		expect(file.all(/\/Subtype \/Link/)).toHaveLength(0);
	});

	it('draws the Latin letters that WinAnsi does not have as a letter with a mark', async () => {
		const file = await read(writePdf([pdfTable([{ text: 'Łódź, Příliš, ğ ș ą €' }])]));
		expect(file.contents[0]).toContain('/ActualText <feff0159>');
		expect(file.contents[0]).toContain('/ActualText <feff0219>');
		// `ó` and `€` are in WinAnsi, and `Ł` is a glyph of the standard fonts.
		expect(file.contents[0]).not.toContain('<feff00f3>');
		expect(file.contents[0]).not.toContain('<feff0141>');
	});

	it('stops at a character that no font has, or reports it', async () => {
		const data = [{ text: 'a 日本 日 שלום' }];
		await expect(writePdf([pdfTable(data)])).rejects.toThrow(PdfTextError);
		const drain = async (reader: ReadableStreamDefaultReader<Uint8Array>) => {
			while (!(await reader.read()).done);
		};
		await expect(drain(pdfStream([pdfTable(data)]).getReader())).rejects.toThrow('U+65E5');
		const problems: PdfTextProblem[] = [];
		const file = await read(writePdf([pdfTable(data)], { onTextProblem: (p) => problems.push(p) }));
		expect(problems.map((p) => p.character)).toEqual([...'日本שלום']);
		expect(problems[0]).toMatchObject({ reason: 'glyph', codePoint: 0x65e5, text: data[0].text });
		expect(file.drawn[0].join('')).toContain('a ?? ? ????');
		const cell = file.structure().kids[0].kids[1].kids[0].kids[0];
		expect(cell.body).toContain('/ActualText <feff0061002065e5672c');
	});
});

/** The number of bytes of the outline of each glyph of a font with long offsets. */
function glyphSizes(font: Uint8Array) {
	const view = new DataView(font.slice().buffer);
	let loca = 0;
	let length = 0;
	for (let i = 0; i < view.getUint16(4); i++) {
		const at = 12 + i * 16;
		if (String.fromCharCode(...font.subarray(at, at + 4)) !== 'loca') continue;
		loca = view.getUint32(at + 8);
		length = view.getUint32(at + 12);
	}
	return Array.from(
		{ length: length / 4 - 1 },
		(_, g) => view.getUint32(loca + g * 4 + 4) - view.getUint32(loca + g * 4)
	);
}

describe('pdfFont', () => {
	for (const format of [4, 12] as const) {
		it(`embeds a subset of a font with a cmap of format ${format}`, async () => {
			const font = pdfFont(testFont({ format }));
			const file = await read(
				writePdf([pdfTable([{ text: 'x В' }], { title: '一' })], { fallbackFonts: [font] })
			);
			expect(file.all(/\/Subtype \/Type0/)).toHaveLength(2);
			expect(file.all(/\/BaseFont \/[A-Z]{6}\+TestSans/).length).toBeGreaterThan(0);
			const maps = [...file.objects.values()]
				.map((o) => (o.data ? new TextDecoder().decode(o.data) : ''))
				.filter((t) => t.includes('beginbfchar'));
			expect(maps.join()).toContain('<0003> <0412>');
			expect(maps.join()).toContain('<0004> <4e00>');
			// The glyph of `В` is made of glyphs 1 and 2, and the subset keeps both. Glyph 4 is for the title.
			const programs = [...file.objects.values()].filter((o) => o.body.includes('/Length1'));
			const sizes = programs.map((o) => glyphSizes(o.data!)).sort((a, b) => a.length - b.length);
			expect(sizes[0].map((size) => size > 0)).toEqual([false, true, true, true]);
			expect(sizes[1].map((size) => size > 0)).toEqual([false, false, false, false, true]);
		});
	}

	it('draws all the text with a font of the application', async () => {
		const font = pdfFont({ regular: testFont() });
		const file = await read(writePdf([pdfTable([{ text: 'А' }], { header: false })], { font }));
		expect(file.contents[0]).toContain('<0001> Tj');
		expect(file.all(/\/BaseFont \/Helvetica/)).toHaveLength(0);
	});

	it('refuses a font that does not permit a copy, and keeps one whole that permits no subset', async () => {
		expect(() => pdfFont(testFont({ fsType: 2 }))).toThrow(PdfFontError);
		const bytes = testFont({ fsType: 0x100 });
		const file = await read(
			writePdf([pdfTable([{ text: 'А' }])], { fallbackFonts: [pdfFont(bytes)] })
		);
		const program = [...file.objects.values()].find((o) => o.body.includes('/Length1'))!;
		expect(program.data).toEqual(bytes);
	});

	it('refuses files that are not TrueType fonts', () => {
		expect(() => pdfFont(new Uint8Array(3))).toThrow(PdfFontError);
		expect(() => pdfFont(new TextEncoder().encode('OTTO123456789012'))).toThrow('CFF');
		expect(() => pdfFont(new TextEncoder().encode('ttcf123456789012'))).toThrow('collection');
		expect(() => pdfFont(new TextEncoder().encode('<html></html>...'))).toThrow('TrueType');
	});

	it('gives only its own errors for damaged files', async () => {
		const good = testFont();
		const use = async (bytes: Uint8Array) => {
			try {
				const font = pdfFont(bytes);
				await writePdf([pdfTable([{ text: 'АБВ一' }])], {
					fallbackFonts: [font],
					onTextProblem: () => {}
				});
			} catch (error) {
				expect(error).toBeInstanceOf(PdfFontError);
			}
		};
		for (let length = 0; length < good.length; length += 7) await use(good.slice(0, length));
		let seed = 1;
		const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
		for (let i = 0; i < 400; i++) {
			const bytes = good.slice();
			for (let k = 0; k <= i % 4; k++) bytes[random(bytes.length)] = random(256);
			await use(bytes);
		}
	});
});

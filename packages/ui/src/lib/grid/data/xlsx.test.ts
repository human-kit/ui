import { describe, expect, it } from 'vitest';
import { dateSerial, writeXlsx, xlsxBlob, xlsxSheet, xlsxStream } from './xlsx.js';
import { zip } from './zip.js';

/** Reads the files of a ZIP through its central directory. */
async function unzip(bytes: Uint8Array<ArrayBuffer>) {
	const view = new DataView(bytes.buffer);
	const decoder = new TextDecoder();
	const end = bytes.length - 22;
	expect(view.getUint32(end, true)).toBe(0x06054b50);
	const files = new Map<string, string>();
	let at = view.getUint32(end + 16, true);
	for (let i = 0; i < view.getUint16(end + 10, true); i++) {
		const method = view.getUint16(at + 10, true);
		const size = view.getUint32(at + 20, true);
		const length = view.getUint16(at + 28, true);
		const local = view.getUint32(at + 42, true);
		const name = decoder.decode(bytes.subarray(at + 46, at + 46 + length));
		let data = bytes.subarray(local + 30 + length, local + 30 + length + size);
		if (method === 8) {
			const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
			data = new Uint8Array(await new Response(stream).arrayBuffer());
		}
		expect(data.length).toBe(view.getUint32(at + 24, true));
		files.set(name, decoder.decode(data));
		at += 46 + length;
	}
	return files;
}

function xml(files: Map<string, string>, name: string) {
	const document = new DOMParser().parseFromString(files.get(name)!, 'application/xml');
	expect(document.querySelector('parsererror'), name).toBeNull();
	return document;
}

const rows = [
	{
		name: 'a <b> & "c" \u0001 _x0041_ 😀 \ud800',
		total: 1234.5,
		day: '2024-03-05',
		at: new Date(2024, 2, 5),
		ok: true,
		big: BigInt('12345678901234567890'),
		site: 'https://example.com/?a=1&b=2'
	}
];

describe('writeXlsx', () => {
	for (const compress of [true, false]) {
		it(`writes valid parts${compress ? '' : ' without compression'}`, async () => {
			const bytes = await writeXlsx(
				[
					xlsxSheet(rows, {
						name: "My 'data': [1]",
						columns: [
							'name',
							{ field: 'total', format: { currency: 'US$' }, width: 20 },
							{ field: 'day', format: 'date' },
							{ field: 'at' },
							'ok',
							'big',
							{ field: 'site', href: (site) => site },
							{ header: 'sum', formula: (line) => `=B${line}*2` },
							{ header: 'bad', value: () => ({ link: 'javascript:alert(1)' }) }
						],
						top: [[{ value: 'Title', style: { bold: true, fill: '#ff0000', align: 'center' } }]],
						merges: ['A1:C1'],
						bottom: [[null, { formula: 'SUM(B3:B3)', value: 1234.5 }]],
						freeze: { rows: 2, columns: 1 },
						autoFilter: true
					}),
					xlsxSheet(rows, { name: "My 'data': [1]", columns: ['total'] })
				],
				{ compress }
			);
			const files = await unzip(bytes);
			for (const name of files.keys()) xml(files, name);
			const workbook = xml(files, 'xl/workbook.xml');
			expect(Array.from(workbook.querySelectorAll('sheet'), (s) => s.getAttribute('name'))).toEqual(
				["My 'data'   1", "My 'data'   1 (2)"]
			);
			expect(workbook.querySelector('definedName')?.textContent).toBe(
				"'My ''data''   1'!$A$2:$I$3"
			);
			const sheet = xml(files, 'xl/worksheets/sheet1.xml');
			const cell = (ref: string) => sheet.querySelector(`c[r="${ref}"]`);
			expect(cell('B3')?.textContent).toBe('1234.5');
			expect(cell('C3')?.textContent).toBe('45356');
			expect(cell('D3')?.textContent).toBe('45356');
			expect(cell('E3')?.getAttribute('t')).toBe('b');
			expect(cell('F3')?.getAttribute('t')).toBe('s');
			expect(cell('H3')?.querySelector('f')?.textContent).toBe('B3*2');
			expect(sheet.querySelector('pane')?.getAttribute('topLeftCell')).toBe('B3');
			expect(sheet.querySelector('autoFilter')?.getAttribute('ref')).toBe('A2:I3');
			expect(sheet.querySelector('mergeCell')?.getAttribute('ref')).toBe('A1:C1');
			expect(sheet.querySelectorAll('hyperlink')).toHaveLength(1);
			const relations = xml(files, 'xl/worksheets/_rels/sheet1.xml.rels');
			expect(relations.querySelector('Relationship')?.getAttribute('Target')).toBe(rows[0].site);
			const strings = xml(files, 'xl/sharedStrings.xml').querySelectorAll('t');
			expect(Array.from(strings, (t) => t.textContent)).toContain(
				'a <b> & "c" _x0001_ _x005F_x0041_ 😀 \ufffd'
			);
			expect(files.get('xl/styles.xml')).toContain('formatCode="&quot;US$&quot; #,##0.00"');
		});
	}

	it('gives the same file as bytes, as a Blob and as a stream', async () => {
		const data = Array.from({ length: 3000 }, (_, id) => ({ id, name: `name ${id}` }));
		for (const compress of [true, false]) {
			const bytes = await writeXlsx([xlsxSheet(data)], { compress });
			const blob = await xlsxBlob([xlsxSheet(data)], { compress });
			const stream = new Response(xlsxStream([xlsxSheet(data)], { compress }));
			expect(new Uint8Array(await blob.arrayBuffer())).toEqual(bytes);
			expect(new Uint8Array(await stream.arrayBuffer())).toEqual(bytes);
			expect(blob.type).toContain('spreadsheetml.sheet');
		}
	});

	it('puts a text in its cell after the limit of shared texts', async () => {
		const data = Array.from({ length: 70000 }, (_, id) => ({ name: `n<${id}>` }));
		const files = await unzip(await writeXlsx([xlsxSheet(data)]));
		const sheet = files.get('xl/worksheets/sheet1.xml')!;
		expect(sheet).toContain('t="inlineStr"><is><t xml:space="preserve">n&lt;69999&gt;</t>');
		expect(files.get('xl/sharedStrings.xml')).toContain('uniqueCount="65536"');
	});

	it('stops a stream that the reader cancels, and fails for a bad sheet', async () => {
		const data = Array.from({ length: 20000 }, (_, id) => ({ id }));
		const reader = xlsxStream([xlsxSheet(data)]).getReader();
		await reader.read();
		await reader.cancel();
		const bad = xlsxStream([xlsxSheet(data, { merges: ['x:y'] })]).getReader();
		const drain = async () => {
			while (!(await bad.read()).done);
		};
		await expect(drain()).rejects.toThrow('range');
	});

	it('does not make a formula from the data of a field', async () => {
		const data = [{ name: 'x' }];
		Object.assign(data[0], { name: { formula: 'SUM(A1)' } });
		const files = await unzip(await writeXlsx([xlsxSheet(data, { columns: ['name'] })]));
		expect(files.get('xl/worksheets/sheet1.xml')).not.toContain('<f>');
	});

	it('counts dates from 1899, with the day that did not exist', () => {
		expect(dateSerial(1900, 1, 1)).toBe(1);
		expect(dateSerial(1900, 2, 28)).toBe(59);
		expect(dateSerial(1900, 3, 1)).toBe(61);
		expect(dateSerial(2024, 3, 5, 43200000)).toBe(45356.5);
		expect(dateSerial(1899, 12, 31)).toBeNaN();
	});

	it('refuses a file that a spreadsheet cannot open', async () => {
		await expect(writeXlsx([])).rejects.toThrow();
		await expect(
			writeXlsx([xlsxSheet(rows, { columns: ['total'], merges: ['A1:" /><x '] as never })])
		).rejects.toThrow('range');
		await expect(
			writeXlsx([xlsxSheet(rows, { columns: ['total'], headerStyle: { fill: 'red' } })])
		).rejects.toThrow('#RRGGBB');
	});

	it('writes a ZIP with a correct checksum', async () => {
		const bytes = await zip([{ name: 'a.txt', chunks: ['hello'] }], false);
		const view = new DataView(bytes.buffer);
		// The data descriptor comes after the header, the name and the data.
		const descriptor = 30 + 'a.txt'.length + 'hello'.length;
		expect(view.getUint32(descriptor, true)).toBe(0x08074b50);
		expect(view.getUint32(descriptor + 4, true)).toBe(0x3610a686);
		const central = view.getUint32(bytes.length - 6, true);
		expect(view.getUint32(central + 16, true)).toBe(0x3610a686);
	});
});

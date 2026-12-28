import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { GridExportApi } from './export/index.js';
import Excel from './grid-excel-extras-test.svelte';

type Order = {
	id: number;
	team: string;
	client: string;
	price: number;
	qty: number;
	total: number;
};
type Handle = { grid: { mounted: boolean; exports: GridExportApi<Order> } };
const handle = () => (globalThis as unknown as { excelTest: Handle }).excelTest;

/** The text of each file of a package. */
async function unzip(blob: Blob) {
	const bytes = new Uint8Array(await blob.arrayBuffer());
	const view = new DataView(bytes.buffer);
	const files = new Map<string, string>();
	let end = bytes.length - 22;
	while (view.getUint32(end, true) !== 0x06054b50) end--;
	let at = view.getUint32(end + 16, true);
	for (let i = 0; i < view.getUint16(end + 10, true); i++) {
		const size = view.getUint32(at + 20, true);
		const nameLength = view.getUint16(at + 28, true);
		const local = view.getUint32(at + 42, true);
		const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength));
		const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
		const data = new Blob([bytes.slice(start, start + size)]);
		files.set(
			name,
			await new Response(data.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()
		);
		at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
	}
	return files;
}

const PNG = Uint8Array.from(
	atob(
		'iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAFklEQVR4nGP8z0AaYCJR/aiGUQ1DSAMAQBAB/0+Vn5sAAAAASUVORK5CYII='
	),
	(c) => c.charCodeAt(0)
);

async function mount(props: { grouped?: boolean } = {}) {
	render(Excel, props);
	await vi.waitFor(() => expect(handle().grid.mounted).toBe(true));
}
const sheetOf = async (options: Parameters<GridExportApi<Order>['xlsx']>[0]) => {
	const files = await unzip((await handle().grid.exports.xlsx({ download: false, ...options }))!);
	return { files, sheet: files.get('xl/worksheets/sheet1.xml')! };
};

describe('Grid export to Excel, the parts that are opt-in', () => {
	it('writes only values without the options', async () => {
		await mount();
		const { files, sheet } = await sheetOf({});
		expect(sheet).not.toContain('<f>');
		expect(sheet).not.toContain('sheetProtection');
		expect(sheet).not.toContain('pageSetup');
		expect([...files.keys()].some((name) => name.includes('comments'))).toBe(false);
	});

	it('keeps the formulas of cells and of calculated columns, also around group lines', async () => {
		await mount({ grouped: true });
		const { sheet } = await sheetOf({ formulas: true });
		const formulas = [...sheet.matchAll(/<c r="([A-Z]+)(\d+)"[^>]*><f>([^<]*)<\/f>/g)];
		expect(formulas).toHaveLength(6);
		// Each formula reads the cells of its own line.
		for (const [, , line, text] of formulas)
			expect([...text.matchAll(/[A-Z]+(\d+)/g)].map((m) => m[1])).toContain(line);
		expect(sheet).toMatch(/<f>ROUND\([A-Z]+\d+\*2,0\)<\/f><v>40<\/v>/);
	});

	it('writes notes, links, pictures, the page and the protection', async () => {
		await mount();
		const { files, sheet } = await sheetOf({
			notes: true,
			page: {
				size: 'a4',
				orientation: 'landscape',
				fitToWidth: true,
				gridLines: true,
				footer: 'Page &P of &N',
				repeatHeaders: true
			},
			protect: { password: 'test', editable: ['qty'] },
			cell(cell) {
				if (cell.id === 'team' && cell.kind === 'row')
					return { image: PNG, height: 16, text: String(cell.value) };
				if (cell.id === 'client' && cell.kind === 'row')
					return { link: `https://example.com/${cell.row.id}`, text: String(cell.value) };
			}
		});
		expect(files.get('xl/comments1.xml')).toContain('Pays late &amp; &lt;often&gt;');
		expect(files.get('xl/drawings/vmlDrawing1.vml')).toContain('<x:Row>2</x:Row>');
		expect(files.get('xl/drawings/drawing1.xml')!.match(/<xdr:pic>/g)).toHaveLength(3);
		expect([...files.keys()].filter((name) => name.startsWith('xl/media/'))).toHaveLength(1);
		expect(files.get('xl/worksheets/_rels/sheet1.xml.rels')).toContain('https://example.com/2');
		expect(sheet).toContain('paperSize="9" orientation="landscape" fitToWidth="1"');
		expect(sheet).toContain('<oddFooter>&amp;CPage &amp;P of &amp;N</oddFooter>');
		expect(sheet).toContain('<sheetProtection password="CBEB" sheet="1"');
		expect(files.get('xl/styles.xml')).toContain('<protection locked="0"/>');
		expect(files.get('xl/workbook.xml')).toContain('_xlnm.Print_Titles');
	});
});

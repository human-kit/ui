/** A reader of the files that the PDF export writes, and a small TrueType font for its tests. */

export type PdfObject = { body: string; data?: Uint8Array };

const latin = new TextDecoder('windows-1252');

async function inflate(data: Uint8Array): Promise<Uint8Array> {
	const stream = new Blob([data.slice()]).stream().pipeThrough(new DecompressionStream('deflate'));
	return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Reads each object through the cross-reference stream, so a wrong position fails. */
export async function readPdf(bytes: Uint8Array) {
	// One character for each byte, so that the positions in the text are the positions in the file.
	let text = '';
	for (let i = 0; i < bytes.length; i += 8192)
		text += String.fromCharCode(...bytes.subarray(i, i + 8192));
	if (!text.startsWith('%PDF-1.7')) throw new Error('Not a PDF file');
	const start = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(text)?.[1]);

	async function at(offset: number): Promise<PdfObject & { id: number }> {
		const head = /^(\d+) 0 obj\n/.exec(text.slice(offset, offset + 30));
		if (!head) throw new Error(`No object at ${offset}`);
		const from = offset + head[0].length;
		const open = text.indexOf('>>\nstream\n', from);
		const body = text.slice(from, open + 2);
		const length = Number(/\/Length (\d+) *(\/Filter \/FlateDecode )?>>$/.exec(body)?.[1]);
		let data = bytes.subarray(open + 10, open + 10 + length);
		if (body.includes('/FlateDecode')) data = await inflate(data);
		if (!text.startsWith('\nendstream', open + 10 + length)) throw new Error('A wrong length');
		return { id: Number(head[1]), body, data };
	}

	const table = await at(start);
	const size = Number(/\/Size (\d+)/.exec(table.body)![1]);
	const root = Number(/\/Root (\d+)/.exec(table.body)![1]);
	const info = Number(/\/Info (\d+)/.exec(table.body)![1]);
	const view = new DataView(table.data!.buffer, table.data!.byteOffset);
	const objects = new Map<number, PdfObject>();
	const packs = new Map<number, string[]>();
	for (let id = 1; id < size; id++) {
		const type = view.getUint8(id * 7);
		const first = view.getUint32(id * 7 + 1);
		const second = view.getUint16(id * 7 + 5);
		if (type === 1) {
			const found = await at(first);
			if (found.id !== id) throw new Error(`Object ${id} is object ${found.id}`);
			objects.set(id, found);
		} else if (type === 2) {
			let pack = packs.get(first);
			if (!pack) {
				const found = await at(view.getUint32(first * 7 + 1));
				const skip = Number(/\/First (\d+)/.exec(found.body)![1]);
				const content = latin.decode(found.data);
				const header = content.slice(0, skip).trim().split(' ').map(Number);
				pack = [];
				for (let i = 0; i < header.length; i += 2) {
					const end = i + 3 < header.length ? skip + header[i + 3] : content.length;
					pack[i / 2] = content.slice(skip + header[i + 1], end).trim();
				}
				packs.set(first, pack);
			}
			objects.set(id, { body: pack[second] });
		} else throw new Error(`Object ${id} is not in the file`);
	}

	const get = (id: number) => {
		const found = objects.get(id);
		if (!found) throw new Error(`No object ${id}`);
		return found;
	};
	/** The object numbers of a key, which has one reference or a list of them. */
	const refs = (body: string, key: string): number[] => {
		const found = new RegExp(`/${key} (\\[[^\\]]*\\]|\\d+ 0 R)`).exec(body)?.[1] ?? '';
		return [...found.matchAll(/(\d+) 0 R/g)].map((m) => Number(m[1]));
	};
	const catalog = get(root).body;
	const pages = refs(get(refs(catalog, 'Pages')[0]).body, 'Kids').map(get);
	const contents = pages.map((page) =>
		refs(page.body, 'Contents')
			.map((id) => latin.decode(get(id).data))
			.join('\n')
	);
	/** The texts that each page draws, in order, without the fonts of the application. */
	const drawn = contents.map((content) =>
		[...content.matchAll(/\(((?:\\.|[^\\)])*)\) Tj/g)].map(([, operand]) =>
			latin.decode(
				Uint8Array.from(
					operand.replace(/\\([0-7]{3}|.)/g, (_, c: string) =>
						String.fromCharCode(c.length === 3 ? parseInt(c, 8) : c.charCodeAt(0))
					),
					(c) => c.charCodeAt(0)
				)
			)
		)
	);

	/** The structure as a tree of types, with the checks of each link to its parent. */
	type Node = { type: string; body: string; kids: Node[] };
	function structure(): Node {
		const tree = get(refs(catalog, 'StructTreeRoot')[0]).body;
		const node = (id: number, parent: number): Node => {
			const { body } = get(id);
			if (refs(body, 'P')[0] !== parent) throw new Error(`A wrong parent of ${id}`);
			// One reference, or a list of them.
			const kids = /\/K (\[(?:\d+ 0 R ?)*\]|\d+ 0 R)/.exec(body)?.[1] ?? '';
			return {
				type: /\/S \/(\w+)/.exec(body)![1],
				body,
				kids: [...kids.matchAll(/(\d+) 0 R/g)].map((m) => node(Number(m[1]), id))
			};
		};
		return node(refs(tree, 'K')[0], refs(catalog, 'StructTreeRoot')[0]);
	}

	/** Checks that each marked content of each page is in the element that the parent tree gives. */
	function checkMarks() {
		const tree = get(refs(get(refs(catalog, 'StructTreeRoot')[0]).body, 'ParentTree')[0]).body;
		const values = new Map(
			[...tree.matchAll(/(\d+) (\d+) 0 R/g)].map((m) => [Number(m[1]), Number(m[2])])
		);
		const kids = refs(get(refs(catalog, 'Pages')[0]).body, 'Kids');
		pages.forEach((page, i) => {
			const key = Number(/\/StructParents (\d+)/.exec(page.body)![1]);
			const elements = [...get(values.get(key)!).body.matchAll(/(\d+) 0 R/g)].map((m) =>
				Number(m[1])
			);
			const marks = [...contents[i].matchAll(/\/MCID (\d+)/g)].map((m) => Number(m[1]));
			if (marks.length !== elements.length) throw new Error('Marks without elements');
			elements.forEach((element, mcid) => {
				if (!get(element).body.includes(`/Pg ${kids[i]} 0 R /MCID ${mcid} >>`)) {
					const own = get(element).body.includes(`/Pg ${kids[i]} 0 R /K ${mcid} `);
					if (!own) throw new Error(`Mark ${mcid} of page ${i + 1} is not in its element`);
				}
			});
		});
		return true;
	}

	return {
		objects,
		catalog,
		info: get(info).body,
		pages,
		contents,
		drawn,
		/** All the bodies that match. */
		all: (pattern: RegExp) => [...objects.values()].filter((o) => pattern.test(o.body)),
		refs,
		get,
		structure,
		checkMarks
	};
}

type Bytes = number[];
const u16 = (n: number): Bytes => [(n >> 8) & 255, n & 255];
const u32 = (n: number): Bytes => [...u16(Math.floor(n / 65536)), ...u16(n & 65535)];

/**
 * A font with these glyphs: 1 is `А` (U+0410), 2 is `Б`, 3 is `В` and is made of glyphs 1 and 2, and 4 is
 * the ideograph U+4E00.
 */
export function testFont({
	fsType = 0,
	format = 4,
	name = 'TestSans'
}: { fsType?: number; format?: 4 | 12; name?: string } = {}): Uint8Array {
	const square = [
		...u16(1),
		...u16(0),
		...u16(0),
		...u16(500),
		...u16(700),
		...u16(3),
		...u16(0),
		// Four points on the line, with coordinates of two bytes.
		1,
		1,
		1,
		1,
		...u16(0),
		...u16(500),
		...u16(0),
		...u16(65536 - 500),
		...u16(0),
		...u16(0),
		...u16(700),
		...u16(0)
	];
	const composite = [
		...u16(65535),
		...u16(0),
		...u16(0),
		...u16(500),
		...u16(700),
		// Glyph 1 with two bytes of position, and more components.
		...u16(0x23),
		...u16(1),
		...u16(0),
		...u16(0),
		...u16(0x02),
		...u16(2),
		0,
		0
	];
	const outlines = [[], square, square, composite, square];
	const glyf: Bytes = [];
	const loca: Bytes = [...u32(0)];
	for (const outline of outlines) {
		glyf.push(...outline, ...new Array(outline.length % 2).fill(0));
		loca.push(...u32(glyf.length));
	}
	const codes = [
		[0x410, 1],
		[0x411, 2],
		[0x412, 3],
		[0x4e00, 4]
	];
	let subtable: Bytes;
	if (format === 4) {
		const segments = [...codes, [0xffff, 0]];
		subtable = [
			...u16(4),
			...u16(16 + segments.length * 8),
			...u16(0),
			...u16(segments.length * 2),
			...u16(0),
			...u16(0),
			...u16(0),
			...segments.flatMap(([c]) => u16(c)),
			...u16(0),
			...segments.flatMap(([c]) => u16(c)),
			...segments.flatMap(([c, g]) => u16((g - c + 65536) % 65536)),
			...segments.flatMap(() => u16(0))
		];
	} else {
		subtable = [
			...u16(12),
			...u16(0),
			...u32(16 + codes.length * 12),
			...u32(0),
			...u32(codes.length),
			...codes.flatMap(([c, g]) => [...u32(c), ...u32(c), ...u32(g)])
		];
	}
	const head = new Array<number>(54).fill(0);
	head.splice(18, 2, ...u16(1000));
	head.splice(40, 4, ...u16(500), ...u16(700));
	head.splice(50, 2, ...u16(1));
	const hhea = new Array<number>(36).fill(0);
	hhea.splice(4, 4, ...u16(800), ...u16(65536 - 200));
	hhea.splice(34, 2, ...u16(5));
	const os2 = new Array<number>(78).fill(0);
	os2.splice(8, 2, ...u16(fsType));
	const postScript = [...name].flatMap((c) => u16(c.charCodeAt(0)));
	const tables: [string, Bytes][] = [
		['OS/2', os2],
		[
			'cmap',
			[...u16(0), ...u16(1), ...u16(3), ...u16(format === 4 ? 1 : 10), ...u32(12), ...subtable]
		],
		['glyf', glyf],
		['head', head],
		['hhea', hhea],
		['hmtx', [500, 600, 700, 800, 1000].flatMap((w) => [...u16(w), ...u16(0)])],
		['loca', loca],
		['maxp', [...u32(0x00010000), ...u16(5)]],
		[
			'name',
			[
				...u16(0),
				...u16(1),
				...u16(18),
				...u16(3),
				...u16(1),
				...u16(0x409),
				...u16(6),
				...u16(postScript.length),
				...u16(0),
				...postScript
			]
		]
	];
	const file: Bytes = [...u32(0x00010000), ...u16(tables.length), ...u16(0), ...u16(0), ...u16(0)];
	let offset = 12 + tables.length * 16;
	const data: Bytes = [];
	for (const [tag, table] of tables) {
		file.push(
			...[...tag].map((c) => c.charCodeAt(0)),
			...u32(0),
			...u32(offset),
			...u32(table.length)
		);
		const padded = [...table, ...new Array((4 - (table.length % 4)) % 4).fill(0)];
		data.push(...padded);
		offset += padded.length;
	}
	return Uint8Array.from([...file, ...data]);
}

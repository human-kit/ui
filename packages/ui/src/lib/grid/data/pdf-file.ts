/**
 * The objects of a PDF file, one after the other: object streams, a cross-reference stream and streams
 * that `CompressionStream` compresses when the platform has it.
 */

type Data = Uint8Array<ArrayBuffer>;

/** One object. `dict` has the entries of the dictionary of a stream. The texts are ASCII. */
export type PdfPart =
	| { id: number; body: string; dict?: never; data?: never }
	| { id: number; body?: never; dict: string; data: string | Uint8Array };

// Objects in one object stream, and bytes of one part of the output.
const PACK = 200;
const PART = 65536;
// Streams that can wait for their compression at the same time.
const WAITING = 8;

const encoder = new TextEncoder();

/** A string of text: ASCII as it is, and other texts as UTF-16. */
export function textString(text: string): string {
	if (/^[\x20-\x7e]*$/.test(text)) return `(${text.replace(/[\\()]/g, '\\$&')})`;
	let out = 'feff';
	for (let i = 0; i < text.length; i++) out += text.charCodeAt(i).toString(16).padStart(4, '0');
	return `<${out}>`;
}

export function dateString(date: Date): string {
	return `(D:${date.toISOString().replace(/[-:T]/g, '').slice(0, 14)}Z)`;
}

async function deflate(data: Data): Promise<Data | null> {
	let stream: CompressionStream;
	try {
		stream = new CompressionStream('deflate');
	} catch {
		return null;
	}
	const writer = stream.writable.getWriter();
	// The read side runs at the same time, or the write side waits without end.
	const out = new Response(stream.readable).arrayBuffer();
	const written = writer.write(data).then(() => writer.close());
	const [buffer] = await Promise.all([out, written]);
	return new Uint8Array(buffer);
}

/**
 * The bytes of the file. It reads the objects only when asked, and it holds only the positions of the
 * objects, so the memory does not grow with the text of the file.
 */
export async function* pdfParts(
	objects: Iterable<PdfPart>,
	alloc: () => number,
	{ compress, root, info }: { compress: boolean; root: number; info: number }
): AsyncGenerator<Data> {
	// For each object: its type in the table of positions, and two numbers.
	let types = new Uint8Array(1024);
	let first = new Uint32Array(1024);
	let second = new Uint16Array(1024);
	const place = (id: number, type: number, a: number, b = 0) => {
		if (id >= types.length) {
			const size = Math.max(id + 1, types.length * 2);
			const grow = <T extends Uint8Array | Uint16Array | Uint32Array>(from: T, to: T) => {
				to.set(from);
				return to;
			};
			types = grow(types, new Uint8Array(size));
			first = grow(first, new Uint32Array(size));
			second = grow(second, new Uint16Array(size));
		}
		types[id] = type;
		first[id] = a;
		second[id] = b;
	};

	let offset = 0;
	let ready: Data[] = [];
	let size = 0;
	const push = (bytes: Data) => {
		ready.push(bytes);
		size += bytes.length;
		offset += bytes.length;
	};
	const flush = () => {
		const out = new Uint8Array(size);
		let at = 0;
		for (const bytes of ready) {
			out.set(bytes, at);
			at += bytes.length;
		}
		ready = [];
		size = 0;
		return out;
	};

	// Streams that the platform compresses while the next pages are made. They go to the file in order.
	const queue: { id: number; dict: string; data: Data; packed: Promise<Data | null> }[] = [];
	function stream(id: number, dict: string, data: string | Uint8Array) {
		const bytes = (typeof data === 'string' ? encoder.encode(data) : data) as Data;
		const packed = compress ? deflate(bytes) : Promise.resolve(null);
		// The error comes out where the queue waits for it.
		packed.catch(() => {});
		queue.push({ id, dict, data: bytes, packed });
	}
	/** Writes the oldest streams, until `left` of them wait. */
	async function write(left: number) {
		while (queue.length > left) {
			const { id, dict, data, packed } = queue.shift()!;
			const small = await packed;
			const bytes = small ?? data;
			place(id, 1, offset);
			push(
				encoder.encode(
					`${id} 0 obj\n<< ${dict}${dict && ' '}/Length ${bytes.length}${small ? ' /Filter /FlateDecode' : ''} >>\nstream\n`
				)
			);
			push(bytes);
			push(encoder.encode('\nendstream\nendobj\n'));
		}
	}

	const bodies: string[] = [];
	const ids: number[] = [];
	/** Puts the objects that wait in one object stream. */
	function pack() {
		if (!ids.length) return;
		const id = alloc();
		let header = '';
		let at = 0;
		for (let i = 0; i < ids.length; i++) {
			header += `${ids[i]} ${at} `;
			at += bodies[i].length + 1;
			place(ids[i], 2, id, i);
		}
		const text = `${header}\n${bodies.join('\n')}`;
		const dict = `/Type /ObjStm /N ${ids.length} /First ${header.length + 1}`;
		ids.length = bodies.length = 0;
		stream(id, dict, text);
	}

	// The bytes above 127 tell a transfer that the file is not text.
	push(Uint8Array.of(37, 80, 68, 70, 45, 49, 46, 55, 10, 37, 226, 227, 207, 211, 10));
	for (const part of objects) {
		if (part.body !== undefined) {
			ids.push(part.id);
			bodies.push(part.body);
			if (ids.length >= PACK) pack();
		} else stream(part.id, part.dict, part.data);
		await write(WAITING);
		if (size >= PART) yield flush();
	}
	pack();
	await write(0);

	const table = alloc();
	const start = offset;
	place(table, 1, start);
	const count = table + 1;
	const rows = new Uint8Array(count * 7);
	const out = new DataView(rows.buffer);
	for (let id = 0; id < count; id++) {
		out.setUint8(id * 7, types[id] ?? 0);
		out.setUint32(id * 7 + 1, first[id] ?? 0);
		out.setUint16(id * 7 + 5, id ? (second[id] ?? 0) : 65535);
	}
	stream(table, `/Type /XRef /Size ${count} /W [1 4 2] /Root ${root} 0 R /Info ${info} 0 R`, rows);
	await write(0);
	push(encoder.encode(`startxref\n${start}\n%%EOF\n`));
	yield flush();
}

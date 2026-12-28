/** A ZIP writer. It compresses with `CompressionStream` when the platform has it. */
export type ZipEntry = { name: string; chunks: Iterable<string | Uint8Array> };

// The table is made on the first use, so that a bundle without exports does not run it.
let table: Uint32Array | undefined;
function crcTable(): Uint32Array {
	if (table) return table;
	table = new Uint32Array(256);
	for (let i = 0; i < 256; i++) {
		let c = i;
		for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		table[i] = c;
	}
	return table;
}

/** The CRC-32 of the bytes. `crc` is the result for the bytes before them. */
export function crc32(bytes: Uint8Array, crc = 0): number {
	const CRC = crcTable();
	let c = ~crc;
	for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
	return ~c >>> 0;
}

type Data = Uint8Array<ArrayBuffer>;

function deflater(): CompressionStream | null {
	try {
		return new CompressionStream('deflate-raw');
	} catch {
		return null;
	}
}

/** The size and the checksum of the text of one file. */
type Totals = { size: number; crc: number };

/** The bytes of the chunks in blocks of approximately 64 KB. It reads the chunks only when asked. */
function* blocks(chunks: Iterable<string | Uint8Array>, totals: Totals): Generator<Data> {
	const encoder = new TextEncoder();
	const CRC = crcTable();
	let crc = 0xffffffff;
	const encode = (part: string | Uint8Array): Data => {
		const bytes: Data = typeof part === 'string' ? encoder.encode(part) : new Uint8Array(part);
		for (let i = 0; i < bytes.length; i++) crc = CRC[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
		totals.size += bytes.length;
		totals.crc = (crc ^ 0xffffffff) >>> 0;
		return bytes;
	};
	let text = '';
	for (const chunk of chunks) {
		if (typeof chunk !== 'string') {
			if (text) yield encode(text);
			text = '';
			yield encode(chunk);
			continue;
		}
		text += chunk;
		if (text.length > 65536) {
			yield encode(text);
			text = '';
		}
	}
	if (text) yield encode(text);
}

/**
 * The compressed bytes of the blocks. It writes one block and waits, and only then reads the next one.
 * A pipe between the two streams does not wait on each platform, and then all the text stays in memory.
 */
async function* deflate(input: Iterable<Data>, stream: CompressionStream): AsyncGenerator<Data> {
	const writer = stream.writable.getWriter();
	const reader = stream.readable.getReader();
	let ready: Data[] = [];
	// The read side runs at the same time, or the write side waits without end.
	const done = (async () => {
		for (;;) {
			const { value, done } = await reader.read();
			if (done) return;
			ready.push(value);
		}
	})();
	done.catch(() => {});
	let complete = false;
	try {
		for (const block of input) {
			await writer.write(block);
			const out = ready;
			ready = [];
			yield* out;
		}
		await writer.close();
		await done;
		yield* ready;
		complete = true;
	} finally {
		if (!complete) writer.abort().catch(() => {});
	}
}

/** Fields of 2 or 4 bytes, little end first. */
function record(...fields: [bytes: 2 | 4, value: number][]): Data {
	const out = new Uint8Array(fields.reduce((n, [bytes]) => n + bytes, 0));
	const view = new DataView(out.buffer);
	let at = 0;
	for (const [bytes, value] of fields) {
		if (bytes === 2) view.setUint16(at, value, true);
		else view.setUint32(at, value, true);
		at += bytes;
	}
	return out;
}

// 1980-01-01, the first date of the format. A fixed date gives the same file for the same data.
const DATE = 33;
// The names are UTF-8, and the checksum and the sizes come after the data.
const FLAGS = 0x0800 | 0x0008;
const TOO_LARGE = 'The file is too large for a ZIP without the 64-bit extension';

/**
 * The parts of a ZIP file, one after the other. It holds only one part of the data at a time, so the
 * memory does not grow with the file.
 */
async function* parts(entries: Iterable<ZipEntry>, compress: boolean): AsyncGenerator<Data> {
	const directory: Data[] = [];
	const encoder = new TextEncoder();
	let offset = 0;
	let count = 0;
	for (const { name, chunks } of entries) {
		const path: Data = encoder.encode(name);
		const stream = compress ? deflater() : null;
		const method = stream ? 8 : 0;
		const head = record(
			[4, 0x04034b50],
			[2, 20],
			[2, FLAGS],
			[2, method],
			[2, 0],
			[2, DATE],
			[4, 0],
			[4, 0],
			[4, 0],
			[2, path.length],
			[2, 0]
		);
		yield head;
		yield path;
		const totals: Totals = { size: 0, crc: 0 };
		const text = blocks(chunks, totals);
		let packed = 0;
		for await (const part of stream ? deflate(text, stream) : text) {
			packed += part.length;
			yield part;
		}
		if (totals.size >= 0xffffffff || offset + packed >= 0xffffffff) throw new Error(TOO_LARGE);
		yield record([4, 0x08074b50], [4, totals.crc], [4, packed], [4, totals.size]);
		directory.push(
			record(
				[4, 0x02014b50],
				[2, 20],
				[2, 20],
				[2, FLAGS],
				[2, method],
				[2, 0],
				[2, DATE],
				[4, totals.crc],
				[4, packed],
				[4, totals.size],
				[2, path.length],
				[2, 0],
				[2, 0],
				[2, 0],
				[2, 0],
				[4, 0],
				[4, offset]
			),
			path
		);
		offset += head.length + path.length + packed + 16;
		count++;
	}
	const length = directory.reduce((n, part) => n + part.length, 0);
	yield* directory;
	yield record(
		[4, 0x06054b50],
		[2, 0],
		[2, 0],
		[2, count],
		[2, count],
		[4, length],
		[4, offset],
		[2, 0]
	);
}

/** The ZIP file as a stream. The writer works only as fast as the reader of the stream. */
export function zipStream(entries: Iterable<ZipEntry>, compress = true): ReadableStream<Data> {
	const list = parts(entries, compress);
	return new ReadableStream<Data>({
		async pull(controller) {
			const { value, done } = await list.next();
			if (done) controller.close();
			else controller.enqueue(value);
		},
		async cancel() {
			await list.return(undefined);
		}
	});
}

/** The ZIP file in the parts that the writer made, for a `Blob`. */
export async function zipParts(entries: Iterable<ZipEntry>, compress = true): Promise<Data[]> {
	const out: Data[] = [];
	for await (const part of parts(entries, compress)) out.push(part);
	return out;
}

/** The ZIP file as bytes. */
export async function zip(entries: Iterable<ZipEntry>, compress = true): Promise<Data> {
	const list = await zipParts(entries, compress);
	const result = new Uint8Array(list.reduce((n, part) => n + part.length, 0));
	let at = 0;
	for (const part of list) {
		result.set(part, at);
		at += part.length;
	}
	return result;
}

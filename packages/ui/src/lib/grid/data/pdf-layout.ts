/**
 * The pages of the PDF export: column widths, line breaks, page breaks, the drawing of the cells and the
 * structure of the document. It reads the rows one page at a time.
 */
import type { PdfBand, PdfStyle } from './pdf.js';
import { dateString, textString, type PdfPart } from './pdf-file.js';
import { clean, type FontBook, type Variant } from './pdf-text.js';

export type CellModel = {
	col: number;
	colSpan: number;
	rowSpan: number;
	text: string;
	style: PdfStyle;
	/** A number, which goes to the right. */
	number: boolean;
	/** A value such as a number or a date, which does not break into lines. */
	whole?: boolean;
	link?: string;
	/** A header cell, and what it is the header of. */
	header?: 'Column' | 'Row';
	indent?: number;
};

export type RowModel = {
	section: 'head' | 'body' | 'foot';
	cells: CellModel[];
	/** This row goes on the page of the next row. */
	keep?: boolean;
	/** The heading of a group with lines below it. */
	heading?: boolean;
	/** The groups that hold the row, from the outer one. */
	context?: readonly number[];
	/** A darker line above the row. */
	rule?: boolean;
};

export type TableModel = {
	title?: string;
	columns: readonly { width?: number }[];
	/** The lines that repeat on each page. */
	head: readonly RowModel[];
	body: () => Iterable<RowModel>;
	/** The heading of a group for a page that starts inside it. */
	continued?: (group: number, depth: number) => RowModel;
	/** Some rows of the body, for the widths of the columns. */
	sample: () => Iterable<RowModel>;
	borders: 'all' | 'rows' | 'none';
	borderColor: string;
	repeatColumns: number;
	pageBreak: boolean;
	stretch: boolean;
};

export type Setup = {
	width: number;
	height: number;
	margin: { top: number; right: number; bottom: number; left: number };
	fontSize: number;
	header?: PdfBand;
	footer?: PdfBand;
	info: {
		title?: string;
		author?: string;
		subject?: string;
		keywords?: string;
		creator?: string;
		created?: Date;
	};
	language?: string;
	tagged: boolean;
};

const PAD_X = 4;
const PAD_Y = 3;
const LINE = 1.25;
const BASELINE = 0.95;
const TITLE_SIZE = 1.5;
const BAND_SIZE = 8;
const BAND_HEIGHT = BAND_SIZE * LINE + 6;
const EPSILON = 0.01;
const LINK_COLOR = '#0563C1';

const num = (value: number) => String(Math.round(value * 100) / 100);

const colors = new Map<string, string>();
/** `#RRGGBB` as the three numbers of a PDF color. */
function rgb(color: string): string {
	let found = colors.get(color);
	if (found === undefined) {
		const hex = /^#([0-9a-fA-F]{6})$/.exec(color)?.[1];
		if (!hex) throw new Error(`A color is #RRGGBB, not ${color}`);
		found = [0, 2, 4]
			.map((i) => String(Math.round((parseInt(hex.slice(i, i + 2), 16) / 255) * 1000) / 1000))
			.join(' ');
		colors.set(color, found);
	}
	return found;
}

const variantOf = (style: PdfStyle): Variant =>
	((style.bold ? 1 : 0) | (style.italic ? 2 : 0)) as Variant;

// A line can break after a space, a hyphen or a slash, and on each side of an ideograph.
const IDEOGRAPH = /[\u2e80-\u9fff\uac00-\ud7a3\uf900-\ufaff\uff00-\uffef\u{20000}-\u{3ffff}]/u;
const WORDS =
	/[\u2e80-\u9fff\uac00-\ud7a3\uf900-\ufaff\uff00-\uffef\u{20000}-\u{3ffff}]|[^ \n\-/\u2e80-\u9fff\uac00-\ud7a3\uf900-\ufaff\uff00-\uffef\u{20000}-\u{3ffff}]*[-/]?/gu;
const MARK = /\p{M}/u;

/** The end of the text that fits in `max` units, and at least one character. */
function ellipsize(book: FontBook, text: string, variant: Variant, max: number): string {
	const room = max - book.advance(0x2026, variant);
	let sum = 0;
	let end = 0;
	for (const c of text) {
		sum += book.advance(c.codePointAt(0)!, variant);
		if (sum > room && end) break;
		end += c.length;
	}
	return `${text.slice(0, end).trimEnd()}…`;
}

/** The lines of one paragraph. A line keeps the space at its end, so that a copy keeps the words. */
function wrapLine(book: FontBook, text: string, variant: Variant, max: number, out: string[]) {
	let start = 0;
	let width = 0;
	/** The position of the last place where a line can end, and the width up to it. */
	let cut = 0;
	let cutWidth = 0;
	let previous = '';
	for (let i = 0; i < text.length;) {
		const c = String.fromCodePoint(text.codePointAt(i)!);
		const space = c === ' ';
		if (
			i > start &&
			!space &&
			(previous === ' ' ||
				previous === '-' ||
				previous === '/' ||
				IDEOGRAPH.test(c) ||
				IDEOGRAPH.test(previous))
		) {
			cut = i;
			cutWidth = width;
		}
		const advance = book.advance(c.codePointAt(0)!, variant);
		// After a break at a space, the rest of the word can still be too long.
		while (!space && i > start && width + advance > max && !MARK.test(c)) {
			// A word that is longer than the line breaks at this character.
			const at = cut > start ? cut : i;
			out.push(text.slice(start, at));
			width -= cut > start ? cutWidth : width;
			start = cut = at;
			cutWidth = 0;
		}
		width += advance;
		previous = c;
		i += c.length;
	}
	out.push(text.slice(start));
}

type Measured = {
	model: CellModel;
	lines: string[];
	/** The part of the width of a line that does not fit, as a horizontal scale. */
	scale: number;
};

type State = {
	/** The structure element of the cell. */
	id?: number;
	link?: number;
	/** The page and the number of each part of its content. */
	marks: [page: number, mcid: number][];
	annots: [page: number, annot: number][];
	/** The full text, when the page does not show it as it is. */
	actual?: string;
};

type Laid = {
	row: RowModel;
	cells: Measured[];
	states: State[];
	height: number;
};

/** A row on a page, or the lines `from` to `to` of a row that is taller than a page. */
type Box = {
	laid: Laid;
	from: number;
	to: number;
	height: number;
	/** The last part of its row, after which the structure of the row is complete. */
	last: boolean;
	/** A heading that shows again, which the structure does not have. */
	repeated?: boolean;
};

type Grid = {
	model: TableModel;
	widths: number[];
	slices: number[][];
	id: number;
	sections: Record<RowModel['section'], { id: number; kids: number[] } | undefined>;
};

type Segment = { grid: Grid; title?: string; boxes: Box[]; body: number };

type Page = {
	id: number;
	back: string[];
	front: string[];
	/** The structure element of each marked content of the page. */
	marks: number[];
	annots: string[];
};

export function* layout(
	tables: readonly TableModel[],
	setup: Setup,
	book: FontBook,
	alloc: () => number,
	{ root, info }: { root: number; info: number }
): Generator<PdfPart> {
	const { margin, fontSize, tagged, header, footer } = setup;
	const left = margin.left;
	const available = setup.width - margin.left - margin.right;
	const top = setup.height - margin.top - (header ? BAND_HEIGHT : 0);
	const bottom = margin.bottom + (footer ? BAND_HEIGHT : 0);
	if (available < 40 || top - bottom < 40) throw new Error('The margins leave no room on the page');

	const pagesId = alloc();
	const resources = alloc();
	const documentId = tagged ? alloc() : 0;
	const kids: string[] = [];
	/** The value of the parent tree for each key. */
	const parents: string[] = [];
	const documentKids: number[] = [];
	const grids: Grid[] = [];
	const bands: { id: number; table: string }[] = [];

	let segments: Segment[] = [];
	let y = top;
	/** Rows and titles whose structure objects wait to be written. */
	let waiting: PdfPart[] = [];

	const sizeOf = (style: PdfStyle) => style.size ?? fontSize;

	/** The widths of the columns, and the columns of each page. */
	function fit(model: TableModel): { widths: number[]; slices: number[][] } {
		const n = model.columns.length;
		const natural = new Array<number>(n).fill(PAD_X * 2 + fontSize);
		const least = new Array<number>(n).fill(PAD_X * 2 + fontSize);
		const measure = (row: RowModel) => {
			for (const cell of row.cells) {
				if (cell.colSpan !== 1 || model.columns[cell.col].width !== undefined) continue;
				const size = sizeOf(cell.style);
				const variant = variantOf(cell.style);
				const extra = PAD_X * 2 + (cell.indent ?? 0);
				const text = clean(cell.text);
				for (const line of text.split('\n')) {
					const width = (book.width(line, variant) * size) / 1000 + extra;
					natural[cell.col] = Math.max(natural[cell.col], width);
				}
				const words = cell.whole ? [text] : (text.match(WORDS) ?? []);
				for (const word of words) {
					const width = (book.width(word, variant) * size) / 1000 + extra;
					least[cell.col] = Math.max(least[cell.col], width);
				}
			}
		};
		model.head.forEach(measure);
		for (const row of model.sample()) measure(row);
		const widths = model.columns.map((column, i) => {
			// A given width stays exact: a round up of each column can push the last one to a page of its own.
			if (column.width !== undefined)
				return (natural[i] = least[i] = Math.min(column.width, available));
			// A round up, so that the widest text does not break by a fraction.
			natural[i] = Math.min(Math.ceil(natural[i] + 0.5), available);
			least[i] = Math.min(Math.ceil(least[i] + 0.5), natural[i], available / 2);
			return natural[i];
		});
		const all = Array.from({ length: n }, (_, i) => i);
		const wanted = natural.reduce((a, b) => a + b, 0);
		const needed = least.reduce((a, b) => a + b, 0);
		if (wanted <= available + EPSILON) {
			const flexible = all.filter((i) => model.columns[i].width === undefined);
			const total = flexible.reduce((sum, i) => sum + natural[i], 0);
			if (model.stretch && total)
				for (const i of flexible) widths[i] += ((available - wanted) * natural[i]) / total;
			return { widths, slices: [all] };
		}
		if (needed <= available + EPSILON) {
			// Only the widest columns get narrower: each one to the same width, and not below its words.
			const capped = (cap: number) => natural.map((w, i) => Math.max(least[i], Math.min(w, cap)));
			let low = 0;
			let high = available;
			for (let i = 0; i < 30; i++) {
				const cap = (low + high) / 2;
				if (capped(cap).reduce((a, b) => a + b, 0) > available) high = cap;
				else low = cap;
			}
			return { widths: capped(low), slices: [all] };
		}
		for (let i = 0; i < n; i++)
			widths[i] = Math.max(least[i], Math.min(natural[i], available * 0.4));
		let repeat = Math.max(0, Math.min(model.repeatColumns, n - 1));
		const sum = () => widths.slice(0, repeat).reduce((a, b) => a + b, 0);
		while (repeat && sum() > available * 0.6) repeat--;
		const fixed = sum();
		const slices: number[][] = [];
		for (let i = repeat; i < n;) {
			const slice = all.slice(0, repeat);
			let used = fixed;
			do {
				widths[i] = Math.min(widths[i], available - fixed);
				if (slice.length > repeat && used + widths[i] > available + EPSILON) break;
				used += widths[i];
				slice.push(i++);
			} while (i < n);
			slices.push(slice);
		}
		return { widths, slices };
	}

	/** The least width that a cell has on the pages that show it. */
	function widthOf(grid: Grid, cell: CellModel): number {
		if (cell.colSpan === 1) return grid.widths[cell.col];
		let found = Infinity;
		for (const slice of grid.slices) {
			let width = 0;
			for (const c of slice)
				if (c >= cell.col && c < cell.col + cell.colSpan) width += grid.widths[c];
			if (width) found = Math.min(found, width);
		}
		return found;
	}

	function measureRow(grid: Grid, row: RowModel): Laid {
		let height = fontSize * LINE + PAD_Y * 2;
		const cells = row.cells.map((model): Measured => {
			const size = sizeOf(model.style);
			const variant = variantOf(model.style);
			const max =
				(Math.max(widthOf(grid, model) - PAD_X * 2 - (model.indent ?? 0), 1) * 1000) / size;
			const text = clean(model.text);
			const lines: string[] = [];
			let scale = 1;
			const wrap = model.style.wrap ?? true;
			if (text) {
				const paragraphs = text.split('\n');
				for (const paragraph of wrap ? paragraphs : paragraphs.slice(0, 1)) {
					const width = book.width(paragraph, variant);
					if (width <= max && (wrap || paragraphs.length === 1)) lines.push(paragraph);
					else if (model.whole && width * 0.6 <= max && paragraphs.length === 1) {
						// A number in two lines reads as two numbers, so it gets narrow letters.
						scale = max / width;
						lines.push(paragraph);
					} else if (wrap) wrapLine(book, paragraph, variant, max, lines);
					else lines.push(ellipsize(book, paragraph, variant, max));
				}
			}
			if (model.rowSpan === 1) height = Math.max(height, lines.length * size * LINE + PAD_Y * 2);
			return { model, lines, scale };
		});
		return { row, cells, states: cells.map(() => ({ marks: [], annots: [] })), height };
	}

	/** Rows that must be on one page: merged cells, and a group with its first row. */
	function* blocks(grid: Grid, rows: Iterable<RowModel>): Generator<Laid[]> {
		let block: Laid[] = [];
		const done = () => {
			// A cell of more than one row can need more height than its rows have.
			for (let i = 0; i < block.length; i++) {
				for (const { model, lines } of block[i].cells) {
					if (model.rowSpan === 1) continue;
					const spanned = block.slice(i, i + model.rowSpan);
					const have = spanned.reduce((sum, laid) => sum + laid.height, 0);
					const need = lines.length * sizeOf(model.style) * LINE + PAD_Y * 2;
					if (need > have) spanned[spanned.length - 1].height += need - have;
				}
			}
			const out = block;
			block = [];
			return out;
		};
		for (const row of rows) {
			block.push(measureRow(grid, row));
			if (!row.keep) yield done();
		}
		if (block.length) yield done();
	}

	const whole = (laid: Laid): Box => ({
		laid,
		from: 0,
		to: Infinity,
		height: laid.height,
		last: true
	});

	/** A content of the page that belongs to a structure element. */
	function marked(page: Page, id: number, tag: string, content: string) {
		if (!tagged) return void page.front.push(content);
		const mcid = page.marks.length;
		page.marks.push(id);
		page.front.push(`/${tag} <</MCID ${mcid}>> BDC\n${content}\nEMC`);
		return mcid;
	}

	/** A content that a screen reader skips, for example a header that repeats. */
	function artifact(out: string[], content: string, type = '') {
		if (!tagged) out.push(content);
		else out.push(`/Artifact ${type ? `<</Type /${type}>> BDC` : 'BMC'}\n${content}\nEMC`);
	}

	/** The operators of one line of text at a position, and its width. */
	function text(
		line: string,
		style: PdfStyle,
		color: string,
		x: (width: number) => number,
		baseline: number,
		scale = 1
	): { content: string; width: number; x: number; lost: boolean } {
		const size = sizeOf(style);
		const { runs, lost } = book.runs(line, variantOf(style));
		// The space at the end of a line does not count for the alignment.
		const trail = line.endsWith(' ') ? book.width(line.slice(line.trimEnd().length), 0) : 0;
		const width = ((runs.reduce((sum, run) => sum + run.width, 0) - trail) * size * scale) / 1000;
		const at = x(width);
		const skew = runs.some((run) => run.slot.italic) ? 0.21 : 0;
		let content = `BT ${rgb(color)} rg 1 0 ${skew} 1 ${num(at)} ${num(baseline)} Tm`;
		if (scale !== 1) content += ` ${num(scale * 100)} Tz`;
		let bold = false;
		for (const run of runs) {
			if (run.slot.bold !== bold) {
				bold = run.slot.bold;
				content += bold ? ` 2 Tr ${rgb(color)} RG ${num(size * 0.03)} w` : ' 0 Tr';
			}
			content += run.draw
				? ` ${run.draw(size)}`
				: ` /${run.slot.resource} ${num(size)} Tf ${run.operand} Tj`;
		}
		if (bold) content += ' 0 Tr';
		if (scale !== 1) content += ' 100 Tz';
		return { content: `${content} ET`, width, x: at, lost };
	}

	function drawBox(page: Page, segment: Segment, index: number, slice: number, at: number) {
		const { grid, boxes } = segment;
		const { model } = grid;
		const { laid, from, to, repeated } = boxes[index];
		const columns = grid.slices[slice];
		const head = laid.row.section === 'head';
		const rect = (x: number, yTop: number, w: number, h: number) =>
			`${num(x)} ${num(yTop - h)} ${num(w)} ${num(h)} re`;
		const line = (x1: number, x2: number, yLine: number, color: string, width: number) =>
			`${rgb(color)} RG ${num(width)} w ${num(x1)} ${num(yLine)} m ${num(x2)} ${num(yLine)} l S`;
		for (let k = 0; k < laid.cells.length; k++) {
			const { model: cell, lines, scale } = laid.cells[k];
			let x = left;
			let start: number | undefined;
			let width = 0;
			for (const c of columns) {
				if (c >= cell.col && c < cell.col + cell.colSpan) {
					start ??= x;
					width += grid.widths[c];
				}
				x += grid.widths[c];
			}
			if (start === undefined) continue;
			let height = 0;
			for (let r = index; r < Math.min(index + cell.rowSpan, boxes.length); r++)
				height += boxes[r].height;
			const style = cell.style;
			if (style.fill) page.back.push(`${rgb(style.fill)} rg ${rect(start, at, width, height)} f`);
			if (model.borders === 'all')
				page.back.push(`${rgb(model.borderColor)} RG 0.5 w ${rect(start, at, width, height)} S`);
			else if (model.borders === 'rows')
				page.back.push(line(start, start + width, at - height, model.borderColor, head ? 1 : 0.5));
			if (laid.row.rule && model.borders !== 'none' && from === 0)
				page.back.push(line(start, start + width, at, '#555555', 0.75));

			const state = laid.states[k];
			// The first page of a cell has its content in the structure, and each other one shows it again.
			const shown =
				slice > 0 &&
				grid.slices
					.slice(0, slice)
					.some((list) => list.some((c) => c >= cell.col && c < cell.col + cell.colSpan));
			const again = repeated || shown || (head && state.marks.length > 0);
			const visible = lines.slice(from, to);
			if (tagged && !repeated) state.id ??= alloc();
			if (!visible.length) continue;
			const size = sizeOf(style);
			const lineHeight = size * LINE;
			const free = height - visible.length * lineHeight - PAD_Y * 2;
			const down = style.valign === 'center' ? free / 2 : style.valign === 'bottom' ? free : 0;
			const indent = cell.indent ?? 0;
			const color = style.color ?? (cell.link ? LINK_COLOR : '#000000');
			const align = style.align ?? (cell.number ? 'right' : 'left');
			const out: string[] = [];
			let lost = false;
			const link = { left: Infinity, right: -Infinity, top: 0, bottom: 0 };
			for (let i = 0; i < visible.length; i++) {
				const baseline = at - PAD_Y - down - size * BASELINE - i * lineHeight;
				const drawn = text(
					visible[i],
					style,
					color,
					(w) =>
						align === 'right'
							? start + width - PAD_X - w
							: align === 'center'
								? start + (width - w) / 2
								: start + PAD_X + indent,
					baseline,
					scale
				);
				lost ||= drawn.lost;
				out.push(drawn.content);
				if (cell.link) {
					page.back.push(line(drawn.x, drawn.x + drawn.width, baseline - 1.2, color, 0.5));
					link.left = Math.min(link.left, drawn.x);
					link.right = Math.max(link.right, drawn.x + drawn.width);
					link.top ||= baseline + size * 0.8;
					link.bottom = baseline - size * 0.25;
				}
			}
			const content = out.join('\n');
			if (again) {
				artifact(page.front, content, 'Pagination');
			} else {
				if (tagged) {
					if (cell.link) state.link ??= alloc();
					const tag = cell.link ? 'Link' : cell.header ? 'TH' : 'TD';
					const mcid = marked(page, (state.link ?? state.id)!, tag, content)!;
					state.marks.push([page.id, mcid]);
					// A text that the page cuts or cannot show stays complete for a screen reader and a copy.
					if (lost || visible.some((v) => v.endsWith('…') && !cell.text.includes(v)))
						state.actual = cell.text;
				} else page.front.push(content);
			}
			if (cell.link) {
				const id = alloc();
				let entry = '';
				if (tagged && !again) {
					entry = ` /StructParent ${parents.length}`;
					parents.push(`${state.link} 0 R`);
					state.annots.push([page.id, id]);
				}
				const box = [link.left, link.bottom, link.right, link.top].map(num).join(' ');
				page.annots.push(`${id} 0 R`);
				waiting.push({
					id,
					body: `<< /Type /Annot /Subtype /Link /Rect [${box}] /Border [0 0 0] /F 4 /A << /Type /Action /S /URI /URI ${uri(cell.link)} >> /Contents ${textString(cell.text)}${entry} >>`
				});
			}
		}
	}

	/** The objects of the structure of a row. */
	function* rowStructure(grid: Grid, laid: Laid): Iterable<PdfPart> {
		const section = (grid.sections[laid.row.section] ??= { id: alloc(), kids: [] });
		const row = alloc();
		section.kids.push(row);
		const cells: number[] = [];
		/** The entries of an element for its content. One text on one page has a short form. */
		const content = (state: State) => {
			if (state.marks.length === 1 && !state.annots.length)
				return ` /Pg ${state.marks[0][0]} 0 R /K ${state.marks[0][1]}`;
			const marks = state.marks.map(
				([page, mcid]) => `<< /Type /MCR /Pg ${page} 0 R /MCID ${mcid} >>`
			);
			const annots = state.annots.map(
				([page, annot]) => `<< /Type /OBJR /Pg ${page} 0 R /Obj ${annot} 0 R >>`
			);
			return marks.length || annots.length ? ` /K [${[...marks, ...annots].join(' ')}]` : '';
		};
		for (let k = 0; k < laid.cells.length; k++) {
			const { model: cell } = laid.cells[k];
			const state = laid.states[k];
			const id = (state.id ??= alloc());
			cells.push(id);
			const attributes = [
				cell.header && `/Scope /${cell.header}`,
				cell.colSpan > 1 && `/ColSpan ${cell.colSpan}`,
				cell.rowSpan > 1 && `/RowSpan ${cell.rowSpan}`
			].filter(Boolean);
			const kids = state.link !== undefined ? ` /K ${state.link} 0 R` : content(state);
			yield {
				id,
				body: `<< /Type /StructElem /S /${cell.header ? 'TH' : 'TD'} /P ${row} 0 R${kids}${attributes.length ? ` /A << /O /Table ${attributes.join(' ')} >>` : ''}${state.actual !== undefined ? ` /ActualText ${textString(state.actual)}` : ''} >>`
			};
			if (state.link !== undefined)
				yield {
					id: state.link,
					body: `<< /Type /StructElem /S /Link /P ${id} 0 R${content(state)} >>`
				};
		}
		yield {
			id: row,
			body: `<< /Type /StructElem /S /TR /P ${section.id} 0 R /K [${cells.map((c) => `${c} 0 R`).join(' ')}] >>`
		};
	}

	/** Writes the pages of the rows that wait: one page, or one for each group of columns. */
	function* flush(): Iterable<PdfPart> {
		if (!segments.length) return;
		const count = Math.max(...segments.map((s) => s.grid.slices.length));
		for (let slice = 0; slice < count; slice++) {
			const page: Page = { id: alloc(), back: [], front: [], marks: [], annots: [] };
			const key = parents.length;
			if (tagged) parents.push('');
			let at = top;
			for (const segment of segments) {
				if (segment !== segments[0]) at -= fontSize;
				if (segment.title !== undefined) {
					const size = fontSize * TITLE_SIZE;
					const style = { bold: true, size };
					const title = ellipsize1(segment.title, 1, (available * 1000) / size);
					const drawn = text(title, style, '#000000', () => left, at - size * BASELINE);
					if (slice === 0 && tagged) {
						const id = alloc();
						documentKids.push(id);
						const mcid = marked(page, id, 'H1', drawn.content);
						waiting.push({
							id,
							body: `<< /Type /StructElem /S /H1 /P ${documentId} 0 R /Pg ${page.id} 0 R /K ${mcid}${title === segment.title && !drawn.lost ? '' : ` /ActualText ${textString(segment.title)}`} >>`
						});
					} else if (slice === 0) page.front.push(drawn.content);
					else artifact(page.front, drawn.content, 'Pagination');
					at -= size * LINE + PAD_Y * 2;
				}
				if (slice === 0 && tagged && !documentKids.includes(segment.grid.id))
					documentKids.push(segment.grid.id);
				if (slice < segment.grid.slices.length) {
					for (let i = 0; i < segment.boxes.length; i++) {
						drawBox(page, segment, i, slice, at);
						at -= segment.boxes[i].height;
					}
				} else for (const box of segment.boxes) at -= box.height;
			}
			const content = alloc();
			const back: string[] = [];
			if (page.back.length) artifact(back, page.back.join('\n'));
			yield { id: content, dict: '', data: [...back, ...page.front].join('\n') };
			let contents = `${content} 0 R`;
			if (header || footer) {
				const band = alloc();
				contents = `[${contents} ${band} 0 R]`;
				const title = segments[0].grid.model.title ?? '';
				bands.push({ id: band, table: title });
			}
			let entries = '';
			if (page.annots.length) entries += ` /Annots [${page.annots.join(' ')}]`;
			if (tagged) {
				const marks = alloc();
				parents[key] = `${marks} 0 R`;
				entries += ` /StructParents ${key} /Tabs /S`;
				yield { id: marks, body: `[${page.marks.map((id) => `${id} 0 R`).join(' ')}]` };
			}
			kids.push(`${page.id} 0 R`);
			yield {
				id: page.id,
				body: `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${num(setup.width)} ${num(setup.height)}] /Resources ${resources} 0 R /Contents ${contents}${entries} >>`
			};
		}
		for (const { grid, boxes } of segments)
			for (const box of boxes) if (box.last && tagged) yield* rowStructure(grid, box.laid);
		yield* waiting;
		waiting = [];
		segments = [];
		y = top;
	}

	const ellipsize1 = (value: string, variant: Variant, max: number) => {
		const line = clean(value).replace(/\n/g, ' ');
		return book.width(line, variant) <= max ? line : ellipsize(book, line, variant, max);
	};

	for (const model of tables) {
		const { widths, slices } = model.columns.length ? fit(model) : { widths: [], slices: [[]] };
		const grid: Grid = {
			model,
			widths,
			slices,
			id: tagged ? alloc() : 0,
			sections: { head: undefined, body: undefined, foot: undefined }
		};
		grids.push(grid);
		const head = [...blocks(grid, model.head)].flat();
		const headHeight = head.reduce((sum, laid) => sum + laid.height, 0);
		const titleHeight = model.title === undefined ? 0 : fontSize * TITLE_SIZE * LINE + PAD_Y * 2;
		let segment: Segment | undefined;
		let headDone = false;
		const start = (title: string | undefined) => {
			if (title !== undefined) y -= titleHeight;
			// The header boxes repeat, and only one of them ends the structure of its row.
			const boxes = head.map(whole);
			for (const box of boxes) box.last = !headDone;
			headDone = true;
			segment = { grid, title, boxes, body: 0 };
			segments.push(segment);
			y -= headHeight;
		};
		/** Takes the table to a new page when its next rows need one. */
		const begin = function* (height: number): Iterable<PdfPart> {
			const needed = titleHeight + headHeight + Math.min(height, top - bottom - headHeight);
			const shared =
				!model.pageBreak &&
				slices.length === 1 &&
				segments.every((s) => s.grid.slices.length === 1);
			if (segments.length && (!shared || y - fontSize - needed < bottom)) yield* flush();
			if (segments.length) y -= fontSize;
			start(model.title);
		};
		const place = (box: Box) => {
			segment!.boxes.push(box);
			segment!.body++;
			y -= box.height;
		};
		/** The height of a page below the lines that repeat. */
		const room = top - bottom - headHeight;
		/** A new page, with the headings of the groups that continue on it. */
		const next = function* (context: readonly number[] = []): Iterable<PdfPart> {
			yield* flush();
			start(undefined);
			if (!model.continued) return;
			const headings = context.map((group, depth) =>
				measureRow(grid, model.continued!(group, depth))
			);
			const height = headings.reduce((sum, laid) => sum + laid.height, 0);
			// Headings that fill most of the page leave no room for the rows.
			if (height > room / 2) return;
			for (const laid of headings)
				segment!.boxes.push({ ...whole(laid), last: false, repeated: true });
			y -= height;
		};
		const fits = (height: number) => height <= y - bottom + EPSILON;
		const lineOf = (laid: Laid) => Math.max(...laid.cells.map((c) => sizeOf(c.model.style))) * LINE;
		/** The least height of a row on a page: all of it, or one line when it is taller than a page. */
		const least = (laid: Laid) => (laid.height <= room ? laid.height : lineOf(laid) + PAD_Y * 2);

		for (const block of blocks(grid, model.body())) {
			const height = block.reduce((sum, laid) => sum + laid.height, 0);
			if (!segment) yield* begin(height);
			if (!fits(height) && height <= room && segment!.body) yield* next(block[0].row.context);
			if (fits(height)) {
				for (const laid of block) place(whole(laid));
				continue;
			}
			// The rows that must be together are taller than a page.
			let below = false;
			for (let i = 0; i < block.length; i++) {
				const laid = block[i];
				if (!below) {
					// A heading goes with its first line.
					let need = 0;
					let k = i;
					while (k < block.length - 1 && block[k].row.heading) need += block[k++].height;
					if (!fits(need + least(block[k])) && segment!.body) yield* next(laid.row.context);
				}
				below = !!laid.row.heading;
				if (fits(laid.height)) {
					place(whole(laid));
					continue;
				}
				// One row is taller than a page, so its lines continue on the next pages.
				const tallest = Math.max(1, ...laid.cells.map((c) => c.lines.length));
				const lineHeight = lineOf(laid);
				for (let from = 0; from < tallest;) {
					if (from) yield* next(laid.row.context);
					const lines = Math.max(1, Math.floor((y - bottom - PAD_Y * 2) / lineHeight));
					const to = from + lines;
					place({
						laid,
						from,
						to,
						height: Math.min(lines, tallest - from) * lineHeight + PAD_Y * 2,
						last: to >= tallest
					});
					from = to;
				}
			}
		}
		// A table without rows has its headers.
		if (!segment) yield* begin(0);
		if (model.pageBreak && slices.length > 1) yield* flush();
	}
	yield* flush();

	// The headers and footers come after the pages, because they can show the number of pages.
	for (let i = 0; i < bands.length; i++) {
		const page = {
			page: i + 1,
			pages: bands.length,
			title: setup.info.title ?? '',
			table: bands[i].table
		};
		const out: string[] = [];
		const places = [
			[header, setup.height - margin.top - BAND_SIZE],
			[footer, margin.bottom + BAND_SIZE * 0.25]
		] as const;
		for (const [band, baseline] of places) {
			if (!band) continue;
			const parts = (['left', 'center', 'right'] as const).map((side) => {
				const value = band[side];
				return [side, typeof value === 'function' ? value(page) : (value ?? '')] as const;
			});
			const share = parts.filter(([, value]) => value).length > 1 ? 3 : 1;
			const style = { size: BAND_SIZE, ...band.style };
			const variant = variantOf(style);
			for (const [side, value] of parts) {
				if (!value) continue;
				const line = ellipsize1(value, variant, (available / share) * (1000 / style.size));
				const x = (width: number) =>
					side === 'left'
						? left
						: side === 'right'
							? left + available - width
							: left + (available - width) / 2;
				out.push(text(line, style, style.color ?? '#555555', x, baseline).content);
			}
		}
		const content: string[] = [];
		if (out.length) artifact(content, out.join('\n'), 'Pagination');
		yield { id: bands[i].id, dict: '', data: content.join('\n') };
	}

	const fonts: string[] = [];
	yield* book.parts(alloc, fonts);
	yield { id: resources, body: `<< /Font << ${fonts.join(' ')} >> >>` };
	yield {
		id: pagesId,
		body: `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`
	};

	let structure = '';
	if (tagged) {
		const treeRoot = alloc();
		const tree = alloc();
		for (const grid of grids) {
			if (!documentKids.includes(grid.id)) continue;
			const sections: number[] = [];
			for (const [name, tag] of [
				['head', 'THead'],
				['body', 'TBody'],
				['foot', 'TFoot']
			] as const) {
				const section = grid.sections[name];
				if (!section) continue;
				sections.push(section.id);
				yield {
					id: section.id,
					body: `<< /Type /StructElem /S /${tag} /P ${grid.id} 0 R /K [${section.kids.map((k) => `${k} 0 R`).join(' ')}] >>`
				};
			}
			yield {
				id: grid.id,
				body: `<< /Type /StructElem /S /Table /P ${documentId} 0 R /K [${sections.map((k) => `${k} 0 R`).join(' ')}] >>`
			};
		}
		yield {
			id: documentId,
			body: `<< /Type /StructElem /S /Document /P ${treeRoot} 0 R /K [${documentKids.map((k) => `${k} 0 R`).join(' ')}] >>`
		};
		yield {
			id: tree,
			body: `<< /Nums [${parents.map((value, key) => `${key} ${value}`).join(' ')}] >>`
		};
		yield {
			id: treeRoot,
			body: `<< /Type /StructTreeRoot /K ${documentId} 0 R /ParentTree ${tree} 0 R /ParentTreeNextKey ${parents.length} >>`
		};
		structure = ` /MarkInfo << /Marked true >> /StructTreeRoot ${treeRoot} 0 R`;
	}

	const { title, author, subject, keywords, creator, created } = setup.info;
	const entries = Object.entries({
		Title: title,
		Author: author,
		Subject: subject,
		Keywords: keywords,
		Creator: creator
	}).flatMap(([name, value]) => (value === undefined ? [] : [`/${name} ${textString(value)}`]));
	if (created) entries.push(`/CreationDate ${dateString(created)}`);
	yield { id: info, body: `<< ${entries.join(' ')} >>` };
	const language = setup.language === undefined ? '' : ` /Lang ${textString(setup.language)}`;
	const display = title === undefined ? '' : ' /ViewerPreferences << /DisplayDocTitle true >>';
	yield {
		id: root,
		body: `<< /Type /Catalog /Pages ${pagesId} 0 R${language}${structure}${display} >>`
	};
}

/** A URL as an ASCII string. Spaces, control characters and other scripts become `%XX`. */
function uri(url: string): string {
	const ascii = url.replace(/[^\x21-\x7e]+/g, (part) =>
		encodeURIComponent(part.replace(/[\ud800-\udfff]/g, '\ufffd'))
	);
	return `(${ascii.replace(/[\\()]/g, '\\$&')})`;
}

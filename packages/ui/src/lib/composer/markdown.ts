/**
 * Markdown in and out for the composer, as `@human-kit/ui/composer/markdown`. It works on the
 * JSON value with no editor code and no Markdown library, thus it is small, and it runs on the
 * server too. It reads and writes the subset that the default schema can hold: paragraphs,
 * hard breaks, bold, italic, strikethrough, inline code, links, images, bullet and numbered
 * lists, quotes and fenced code blocks. Other Markdown (a heading, a table) stays as text.
 *
 * A mention chip is written in the markup of `Mention`: `@[Ana](user:42)`.
 */
import { readMentionToken, serializeMentionToken } from '../mention/core/markup.js';
import { sanitizeImageUrl, sanitizeLinkUrl } from './core/url.js';

/** A node of the composer value (JSON in the format of ProseMirror). */
export type MarkdownNode = {
	type: string;
	content?: MarkdownNode[];
	attrs?: Record<string, unknown>;
	marks?: { type: string; attrs?: Record<string, unknown> }[];
	text?: string;
};

type MarkJSON = NonNullable<MarkdownNode['marks']>[number];

export type ToMarkdownOptions = {
	/**
	 * Writers for nodes that the default schema does not have, by node type. A `mention` node is
	 * written in the markup of `Mention` (`@[Ana](user:42)`, without its `data`). The default for
	 * another unknown inline node is its `label`, and nothing for an unknown block.
	 */
	nodes?: Record<string, (node: MarkdownNode) => string>;
};

export type FromMarkdownOptions = {
	/** Reads a single line break in a paragraph as a hard break, not as a space. @default false */
	breaks?: boolean;
	/**
	 * The triggers of the mention markup to read as `mention` nodes. A trigger before a link
	 * (`@[Ana](user:42)`) makes a mention, not a link. Give `[]` to read no mentions.
	 * @default ['@', '#']
	 */
	mentionTriggers?: readonly string[];
};

const DEFAULT_MENTION_TRIGGERS = ['@', '#'];

// ---------------------------------------------------------------------------------------------
// Out
// ---------------------------------------------------------------------------------------------

const MARK_ORDER = ['link', 'bold', 'italic', 'strike', 'code'];

function escapeText(text: string): string {
	// An underscore inside a word opens nothing, thus it stays as it is (`snake_case`).
	return text.replace(/[\\*_`[\]~<]/g, (char, index: number) =>
		char === '_' &&
		/[\p{L}\p{N}]/u.test(text[index - 1] ?? '') &&
		/[\p{L}\p{N}]/u.test(text[index + 1] ?? '')
			? char
			: `\\${char}`
	);
}

/** Escapes what would start a block at the start of a line. */
function escapeLineStart(line: string): string {
	return line
		.replace(/^(\s*)(>|[#+-](?=\s|$))/, '$1\\$2')
		.replace(/^(\s*)(\d+)([.)])(?=\s|$)/, '$1$2\\$3');
}

function codeSpan(text: string): string {
	let fence = '`';
	while (text.includes(fence)) fence += '`';
	const pad = /^`|`$/.test(text) || (/^ .* $/.test(text) && text.trim() !== '');
	return pad ? `${fence} ${text} ${fence}` : `${fence}${text}${fence}`;
}

function quoteTitle(title: unknown): string {
	return typeof title === 'string' && title ? ` "${title.replace(/"/g, '\\"')}"` : '';
}

function destination(url: string): string {
	return /[\s()<>]/.test(url) ? `<${url.replace(/[<>]/g, encodeURIComponent)}>` : url;
}

function openMark(mark: MarkJSON): string {
	switch (mark.type) {
		case 'link':
			return '[';
		case 'bold':
			return '**';
		case 'italic':
			return '*';
		case 'strike':
			return '~~';
		default:
			return '';
	}
}

function closeMark(mark: MarkJSON): string {
	switch (mark.type) {
		case 'link':
			return `](${destination(String(mark.attrs?.href ?? ''))}${quoteTitle(mark.attrs?.title)})`;
		case 'bold':
			return '**';
		case 'italic':
			return '*';
		case 'strike':
			return '~~';
		default:
			return '';
	}
}

function sameMark(a: MarkJSON, b: MarkJSON): boolean {
	return a.type === b.type && JSON.stringify(a.attrs ?? {}) === JSON.stringify(b.attrs ?? {});
}

function sortedMarks(node: MarkdownNode): MarkJSON[] {
	return [...(node.marks ?? [])]
		.filter((mark) => MARK_ORDER.includes(mark.type))
		.sort((a, b) => MARK_ORDER.indexOf(a.type) - MARK_ORDER.indexOf(b.type));
}

function inlineLeaf(node: MarkdownNode, options: ToMarkdownOptions): string {
	const custom = options.nodes?.[node.type];
	if (custom) return custom(node);
	switch (node.type) {
		case 'hardBreak':
			return '\\\n';
		case 'image': {
			const alt = escapeText(String(node.attrs?.alt ?? ''));
			const src = destination(String(node.attrs?.src ?? ''));
			return `![${alt}](${src}${quoteTitle(node.attrs?.title)})`;
		}
		default: {
			const label = node.attrs?.label;
			if (typeof label !== 'string') return '';
			const trigger = typeof node.attrs?.trigger === 'string' ? node.attrs.trigger : '';
			if (node.type === 'mention') {
				const id = node.attrs?.id;
				return serializeMentionToken({
					trigger,
					label,
					id: typeof id === 'number' ? id : String(id ?? '')
				});
			}
			return escapeText(`${trigger}${label}`);
		}
	}
}

/**
 * The spaces at the edges of a marked text go out of its marks: `**word **` is no bold text. A
 * double click on a word also selects the space after it on Windows, thus it is a common case.
 */
function serializeInline(nodes: MarkdownNode[], options: ToMarkdownOptions): string {
	let out = '';
	/** The spaces and the hard breaks after the last text, until a mark ends or the next text. */
	let space = '';
	const active: MarkJSON[] = [];
	for (const node of nodes) {
		const { type, text = '' } = node;
		const isPlain = type === 'text' && !node.marks?.some((mark) => mark.type === 'code');
		if (type === 'hardBreak' || (isPlain && !text.trim())) {
			space += text || inlineLeaf(node, options);
			continue;
		}
		const marks = sortedMarks(node).filter((mark) => mark.type !== 'code');
		let keep = 0;
		while (keep < active.length && keep < marks.length && sameMark(active[keep], marks[keep])) {
			keep++;
		}
		while (active.length > keep) out += closeMark(active.pop() as MarkJSON);
		out += space;
		space = '';
		if (isPlain) {
			out += text.slice(0, -text.trimStart().length);
			space = text.slice(text.trimEnd().length);
		}
		for (let i = keep; i < marks.length; i++) {
			// `![a](b)` is an image, and `@[a](b)` a mention: a link after such a character stays one.
			if (marks[i].type === 'link') out = out.replace(/[!@#]$/, '\\$&');
			out += openMark(marks[i]);
			active.push(marks[i]);
		}
		if (isPlain) out += escapeText(text.trim());
		else out += type === 'text' ? codeSpan(text) : inlineLeaf(node, options);
	}
	while (active.length) out += closeMark(active.pop() as MarkJSON);
	return out + space;
}

function indent(text: string, prefix: string, first = prefix): string {
	return text
		.split('\n')
		.map((line, index) => (index === 0 ? first : line ? prefix : prefix.trimEnd()) + line)
		.join('\n');
}

function serializeBlocks(nodes: MarkdownNode[], options: ToMarkdownOptions, tight = false): string {
	const parts: string[] = [];
	nodes.forEach((node, index) => {
		const text = serializeBlock(node, options);
		if (index > 0) {
			const list = node.type === 'bulletList' || node.type === 'orderedList';
			parts.push(tight && list ? '\n' : '\n\n');
		}
		parts.push(text);
	});
	return parts.join('');
}

function serializeBlock(node: MarkdownNode, options: ToMarkdownOptions): string {
	const content = node.content ?? [];
	switch (node.type) {
		case 'paragraph': {
			// A hard break at the end of a paragraph has no Markdown form.
			let end = content.length;
			while (end > 0 && content[end - 1].type === 'hardBreak') end--;
			return serializeInline(content.slice(0, end), options)
				.split('\n')
				.map((line) => escapeLineStart(line))
				.join('\n');
		}
		case 'blockquote':
			return indent(serializeBlocks(content, options), '> ');
		case 'codeBlock': {
			const text = content.map((child) => child.text ?? '').join('');
			let fence = '```';
			while (text.includes(fence)) fence += '`';
			const language = typeof node.attrs?.language === 'string' ? node.attrs.language : '';
			return `${fence}${language}\n${text}\n${fence}`;
		}
		case 'bulletList':
			return content
				.map((item) => indent(serializeBlocks(item.content ?? [], options, true), '  ', '- '))
				.join('\n');
		case 'orderedList': {
			const start = Number(node.attrs?.order ?? 1);
			const last = String(start + content.length - 1).length;
			return content
				.map((item, index) => {
					const marker = `${start + index}. `.padEnd(last + 2);
					return indent(
						serializeBlocks(item.content ?? [], options, true),
						' '.repeat(marker.length),
						marker
					);
				})
				.join('\n');
		}
		default: {
			const custom = options.nodes?.[node.type];
			if (custom) return custom(node);
			return content.length ? serializeBlocks(content, options) : '';
		}
	}
}

/** Writes a composer value as Markdown. */
export function toMarkdown(value: MarkdownNode, options: ToMarkdownOptions = {}): string {
	const blocks = value.type === 'doc' ? (value.content ?? []) : [value];
	return serializeBlocks(blocks, options);
}

// ---------------------------------------------------------------------------------------------
// In
// ---------------------------------------------------------------------------------------------

const BULLET = /^( {0,3})([-*+])( +|$)(.*)$/;
const ORDERED = /^( {0,3})(\d{1,9})([.)])( +|$)(.*)$/;
const FENCE = /^( {0,3})(`{3,}|~{3,})/;
const QUOTE = /^ {0,3}> ?(.*)$/;

/**
 * The deepest nesting that is read. What is deeper stays as text. Without a limit, a line of `>` or
 * of `[` could use all of the call stack. The text in marks is read one time for each level.
 */
const MAX_BLOCK_DEPTH = 100;
const MAX_MARK_DEPTH = 20;

/** The padding, the marker and the language of a line that opens a code block, or null. */
function fenceAt(line: string): { pad: number; marker: string; language: string } | null {
	const match = FENCE.exec(line);
	if (!match) return null;
	const info = line.slice(match[0].length);
	if (info.includes('`')) return null;
	return {
		pad: match[1].length,
		marker: match[2],
		language: (/^\s*([\w+-]*)/.exec(info) as RegExpExecArray)[1]
	};
}

function isBlank(line: string): boolean {
	return line.trim() === '';
}

function startsBlock(line: string): boolean {
	return BULLET.test(line) || ORDERED.test(line) || fenceAt(line) !== null || QUOTE.test(line);
}

function paragraph(lines: string[], options: FromMarkdownOptions): MarkdownNode {
	// Leading spaces go; trailing spaces stay until the inline pass reads a hard break in them.
	const text = lines
		.map((line) => line.trimStart())
		.join('\n')
		.trimEnd();
	const content = parseInline(text, options);
	return content.length ? { type: 'paragraph', content } : { type: 'paragraph' };
}

/** Removes `width` columns of indentation, or all of it when there is less. */
function dedent(line: string, width: number): string {
	let i = 0;
	while (i < width && line[i] === ' ') i++;
	return line.slice(i);
}

function parseBlocks(lines: string[], options: FromMarkdownOptions, depth = 0): MarkdownNode[] {
	if (depth > MAX_BLOCK_DEPTH) {
		const text = lines.filter((line) => !isBlank(line));
		return text.length ? [paragraph(text, options)] : [];
	}
	const blocks: MarkdownNode[] = [];
	let i = 0;
	while (i < lines.length) {
		const line = lines[i];
		if (isBlank(line)) {
			i++;
			continue;
		}

		const fence = fenceAt(line);
		if (fence) {
			const { pad, marker, language } = fence;
			const body: string[] = [];
			i++;
			while (i < lines.length) {
				const close = lines[i].trim();
				if (close.startsWith(marker) && /^(`+|~+)$/.test(close)) {
					i++;
					break;
				}
				body.push(dedent(lines[i], pad));
				i++;
			}
			const text = body.join('\n');
			blocks.push({
				type: 'codeBlock',
				attrs: { language: language || null },
				...(text ? { content: [{ type: 'text', text }] } : {})
			});
			continue;
		}

		if (QUOTE.test(line)) {
			const inner: string[] = [];
			while (i < lines.length && QUOTE.test(lines[i])) {
				inner.push((QUOTE.exec(lines[i]) as RegExpExecArray)[1]);
				i++;
			}
			const content = parseBlocks(inner, options, depth + 1);
			blocks.push({
				type: 'blockquote',
				content: content.length ? content : [{ type: 'paragraph' }]
			});
			continue;
		}

		const bullet = BULLET.exec(line);
		const ordered = bullet ? null : ORDERED.exec(line);
		if (bullet || ordered) {
			const items: MarkdownNode[] = [];
			const kind = bullet ? bullet[2] : (ordered as RegExpExecArray)[3];
			const order = ordered ? Number(ordered[2]) : 1;
			while (i < lines.length) {
				const match = bullet ? BULLET.exec(lines[i]) : ORDERED.exec(lines[i]);
				if (!match || (bullet ? match[2] : match[3]) !== kind) break;
				const rest = bullet ? match[4] : match[5];
				const width = bullet
					? match[1].length + 1 + Math.min(match[3].length || 1, 4)
					: match[1].length + match[2].length + 1 + Math.min(match[4].length || 1, 4);
				const itemLines = [rest];
				i++;
				while (i < lines.length) {
					const next = lines[i];
					if (isBlank(next)) {
						// A blank line ends the item unless indented content follows it.
						let j = i;
						while (j < lines.length && isBlank(lines[j])) j++;
						if (j < lines.length && /^ +/.test(lines[j]) && dedent(lines[j], width) !== lines[j]) {
							for (; i < j; i++) itemLines.push('');
							continue;
						}
						break;
					}
					const indentWidth = (/^ */.exec(next) as RegExpExecArray)[0].length;
					if (indentWidth >= width) {
						itemLines.push(dedent(next, width));
						i++;
						continue;
					}
					// A lazy continuation line of the paragraph.
					if (!startsBlock(next) && !isBlank(itemLines[itemLines.length - 1])) {
						itemLines.push(next.trim());
						i++;
						continue;
					}
					break;
				}
				const content = parseBlocks(itemLines, options, depth + 1);
				if (content[0]?.type !== 'paragraph') content.unshift({ type: 'paragraph' });
				items.push({ type: 'listItem', content });
				while (i < lines.length && isBlank(lines[i])) {
					// Blank lines between items keep the list going.
					const after = lines[i + 1];
					const nextMatch =
						after === undefined ? null : bullet ? BULLET.exec(after) : ORDERED.exec(after);
					if (!nextMatch) break;
					i++;
				}
			}
			blocks.push(
				bullet
					? { type: 'bulletList', content: items }
					: { type: 'orderedList', attrs: { order }, content: items }
			);
			continue;
		}

		const paragraphLines: string[] = [];
		while (
			i < lines.length &&
			!isBlank(lines[i]) &&
			(paragraphLines.length === 0 || !startsBlock(lines[i]))
		) {
			paragraphLines.push(lines[i]);
			i++;
		}
		blocks.push(paragraph(paragraphLines, options));
	}
	return blocks;
}

type InlineState = {
	marks: MarkJSON[];
	options: FromMarkdownOptions;
	triggers: readonly string[];
	depth: number;
};

/** The mention token that starts at `index`, or null. */
function mentionAt(text: string, index: number, triggers: readonly string[]) {
	if (!triggers.length) return null;
	return readMentionToken(text, index, { triggers });
}

const ESCAPABLE = /[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]/;

function addMark(marks: MarkJSON[], mark: MarkJSON): MarkJSON[] {
	if (marks.some((existing) => existing.type === mark.type)) return marks;
	return [...marks, mark].sort((a, b) => MARK_ORDER.indexOf(a.type) - MARK_ORDER.indexOf(b.type));
}

function textNode(text: string, marks: MarkJSON[]): MarkdownNode {
	return marks.length ? { type: 'text', text, marks } : { type: 'text', text };
}

/**
 * A table with one value for each index of a text, and `end` for the index after it. `step` gives
 * the value of an index from the values of the indexes after it, so the table is filled from the end.
 */
function tableOf(
	text: string,
	end: number,
	step: (index: number, at: (index: number) => number) => number
): (index: number) => number {
	const values = new Int32Array(text.length);
	const at = (index: number) => (index < text.length ? values[index] : end);
	for (let i = text.length - 1; i >= 0; i--) values[i] = step(i, at);
	return at;
}

/** Makes a value the first time that something asks for it. */
function once<T>(make: () => T): () => T {
	let made: { value: T } | undefined;
	return () => (made ??= { value: make() }).value;
}

/**
 * Finds what closes what in one inline text. An opener with no closer is common in plain text, and a
 * search from each opener to the end of the text made the time grow with the square of its length.
 * Here each answer comes from a table that is filled one time, and only if the text needs it.
 */
class InlineScanner {
	readonly #text: string;
	readonly #triggers: readonly string[];
	readonly #closers = new Map<string, (index: number) => number>();

	constructor(text: string, triggers: readonly string[]) {
		this.#text = text;
		this.#triggers = triggers;
	}

	/** The starts of the runs of backticks, by the length of the run. */
	readonly #runs = once(() => {
		const runs = new Map<number, number[]>();
		for (const { 0: run, index } of this.#text.matchAll(/`+/g)) {
			const starts = runs.get(run.length);
			if (starts) starts.push(index);
			else runs.set(run.length, [index]);
		}
		return runs;
	});

	/** From each index, the number of times that its character comes in a row. */
	readonly #lengths = once(() =>
		tableOf(this.#text, 0, (i, at) => (this.#text[i] === this.#text[i + 1] ? at(i + 1) + 1 : 1))
	);

	#runAt(index: number): number {
		return this.#lengths()(index);
	}

	/** The end of the code span that starts at `from` (a run of backticks), or -1. */
	codeSpan(from: number): { end: number; close: number; length: number } {
		const length = this.#runAt(from);
		const starts = this.#runs().get(length) ?? [];
		// The first run of the same length after this one.
		let low = 0;
		let high = starts.length;
		while (low < high) {
			const middle = (low + high) >> 1;
			if (starts[middle] < from + length) low = middle + 1;
			else high = middle;
		}
		const close = starts[low] ?? -1;
		return { end: close === -1 ? -1 : close + length, close, length };
	}

	/**
	 * The start of the closing delimiter for an opening `delimiter` whose content starts at `from`,
	 * or -1. It skips escapes, code spans and mentions, and it takes the last part of a longer run
	 * (`***` closes `**` and then `*`).
	 */
	closer(from: number, delimiter: string): number {
		const char = delimiter[0];
		let closers = this.#closers.get(delimiter);
		if (!closers) {
			closers = tableOf(this.#text, -1, (i, at) => {
				const current = this.#text[i];
				const mention = mentionAt(this.#text, i, this.#triggers);
				if (mention) return at(mention.end);
				if (current === '\\') return at(i + 2);
				if (current === '`') {
					const span = this.codeSpan(i);
					return at(span.end === -1 ? i + span.length : span.end);
				}
				if (current !== char) return at(i + 1);
				const run = this.#runAt(i);
				const before = this.#text[i - 1];
				const after = this.#text[i + run];
				const closes =
					run >= delimiter.length &&
					before !== undefined &&
					!/\s/.test(before) &&
					(char !== '_' || after === undefined || !/[\p{L}\p{N}]/u.test(after));
				return closes ? i + run - delimiter.length : at(i + run);
			});
			this.#closers.set(delimiter, closers);
		}
		// Nothing closes where the content starts: it would have no content.
		const starts = this.#text[from] === char && !mentionAt(this.#text, from, this.#triggers);
		return closers(starts ? from + this.#runAt(from) : from);
	}

	/** From each index, the first `]` that closes a bracket opened before it, or -1. */
	readonly #brackets = once(() =>
		tableOf(this.#text, -1, (i, at) => {
			const char = this.#text[i];
			if (char === '\\') return at(i + 2);
			if (char === '`') {
				const span = this.codeSpan(i);
				return at(span.end === -1 ? i + 1 : span.end);
			}
			if (char === ']') return i;
			if (char !== '[') return at(i + 1);
			const inner = at(i + 1);
			return inner === -1 ? -1 : at(inner + 1);
		})
	);

	/** The end of a bracketed label that starts at `from` (`[`), or -1. */
	bracket(from: number): number {
		return this.#brackets()(from + 1);
	}

	/** From each index, the first index that is not a space. */
	readonly #words = once(() =>
		tableOf(this.#text, this.#text.length, (i, at) => (this.#text[i] === ' ' ? at(i + 1) : i))
	);

	/** From each index of a URL, where it ends: at a space, or at a `)` with no `(`. */
	readonly #urls = once(() =>
		tableOf(this.#text, this.#text.length, (i, at) => {
			const char = this.#text[i];
			if (char === '\\' && i + 1 < this.#text.length) return at(i + 2);
			if (char === ')' || /\s/.test(char)) return i;
			if (char !== '(') return at(i + 1);
			const inner = at(i + 1);
			return this.#text[inner] === ')' ? at(inner + 1) : inner;
		})
	);

	/** From each index, the next `>`, or -1. */
	readonly #angles = once(() =>
		tableOf(this.#text, -1, (i, at) => (this.#text[i] === '>' ? i : at(i + 1)))
	);

	readonly #quotes = { '"': this.#quoteTable('"'), "'": this.#quoteTable("'") };

	/** From each index, the next `quote` with no backslash before it, or -1. */
	#quoteTable(quote: string) {
		return once(() =>
			tableOf(this.#text, -1, (i, at) => {
				const char = this.#text[i];
				if (char === quote) return i;
				return at(char === '\\' && i + 1 < this.#text.length ? i + 2 : i + 1);
			})
		);
	}

	/** Reads `(url "title")` at `from`. */
	destination(from: number): { url: string; title: string | null; end: number } | null {
		const text = this.#text;
		if (text[from] !== '(') return null;
		const words = this.#words();
		const start = words(from + 1);
		const angled = text[start] === '<';
		const end = angled ? this.#angles()(start) : this.#urls()(start);
		if (end === -1) return null;
		let i = words(angled ? end + 1 : end);
		const quote = text[i];
		let title: [number, number] | null = null;
		if (quote === '"' || quote === "'") {
			const close = this.#quotes[quote]()(i + 1);
			if (close === -1) return null;
			title = [i + 1, close];
			i = words(close + 1);
		}
		if (text[i] !== ')') return null;
		// The text is copied only now, for a destination that is complete.
		const plain = (range: string) => range.replace(/\\([\s\S])/g, '$1');
		const url = angled ? text.slice(start + 1, end) : plain(text.slice(start, end));
		return {
			url: url.replace(/%3C/gi, '<').replace(/%3E/gi, '>'),
			title: title && plain(text.slice(...title)),
			end: i + 1
		};
	}
}

function unescape(text: string): string {
	return text.replace(/\\(.)/g, (match, char: string) => (ESCAPABLE.test(char) ? char : match));
}

const DELIMITERS: [string, string][] = [
	['**', 'bold'],
	['__', 'bold'],
	['~~', 'strike'],
	['*', 'italic'],
	['_', 'italic']
];

function parseInlineRange(text: string, state: InlineState, out: MarkdownNode[]) {
	if (state.depth > MAX_MARK_DEPTH) {
		if (text) out.push(textNode(unescape(text), state.marks));
		return;
	}
	const inner = { ...state, depth: state.depth + 1 };
	const scanner = new InlineScanner(text, state.triggers);
	// The spaces at the end of the text wait apart: a line break reads them, and can drop them.
	let buffer = '';
	let spaces = 0;
	const write = (part: string) => {
		let end = part.length;
		while (end > 0 && part[end - 1] === ' ') end--;
		if (end > 0) {
			buffer += ' '.repeat(spaces) + part.slice(0, end);
			spaces = 0;
		}
		spaces += part.length - end;
	};
	const flush = () => {
		buffer += ' '.repeat(spaces);
		spaces = 0;
		if (buffer) out.push(textNode(buffer, state.marks));
		buffer = '';
	};
	let i = 0;
	while (i < text.length) {
		const char = text[i];

		if (char === '\\') {
			const next = text[i + 1];
			if (next === '\n') {
				flush();
				out.push({ type: 'hardBreak' });
				i += 2;
				continue;
			}
			if (next !== undefined && ESCAPABLE.test(next)) {
				write(next);
				i += 2;
				continue;
			}
		}

		if (char === '\n') {
			// Two spaces before a line break make a hard break; otherwise it is a soft break.
			const hard = spaces >= 2 || state.options.breaks;
			spaces = 0;
			if (hard) {
				flush();
				out.push({ type: 'hardBreak' });
			} else {
				write(' ');
			}
			i++;
			continue;
		}

		if (char === '`') {
			const span = scanner.codeSpan(i);
			if (span.end !== -1) {
				let code = text.slice(i + span.length, span.close).replace(/\n/g, ' ');
				if (code.startsWith(' ') && code.endsWith(' ') && /[^ ]/.test(code)) {
					code = code.slice(1, -1);
				}
				flush();
				// Code is literal: it keeps no other mark.
				out.push(textNode(code, [{ type: 'code' }]));
				i = span.end;
				continue;
			}
			write(text.slice(i, i + span.length));
			i += span.length;
			continue;
		}

		const mention = mentionAt(text, i, state.triggers);
		if (mention) {
			flush();
			const { trigger, id, label } = mention.token;
			const node: MarkdownNode = { type: 'mention', attrs: { trigger, id, label, data: null } };
			const marks = state.marks.filter((mark) => mark.type !== 'code');
			if (marks.length) node.marks = marks;
			out.push(node);
			i = mention.end;
			continue;
		}

		if (char === '!' && text[i + 1] === '[') {
			const close = scanner.bracket(i + 1);
			const target = close === -1 ? null : scanner.destination(close + 1);
			if (target) {
				const src = sanitizeImageUrl(target.url);
				if (!src) {
					// An unsafe image keeps its text only.
					write(unescape(text.slice(i + 2, close)));
					i = target.end;
					continue;
				}
				{
					flush();
					const alt = unescape(text.slice(i + 2, close));
					const image: MarkdownNode = {
						type: 'image',
						attrs: { src, alt: alt || null, title: target.title }
					};
					if (state.marks.length) image.marks = state.marks.filter((mark) => mark.type === 'link');
					if (!image.marks?.length) delete image.marks;
					out.push(image);
					i = target.end;
					continue;
				}
			}
		}

		if (char === '[') {
			const close = scanner.bracket(i);
			const target = close === -1 ? null : scanner.destination(close + 1);
			if (target && close > i + 1) {
				flush();
				const href = sanitizeLinkUrl(target.url);
				const marks = href
					? addMark(state.marks, { type: 'link', attrs: { href, title: target.title } })
					: state.marks;
				parseInlineRange(text.slice(i + 1, close), { ...inner, marks }, out);
				i = target.end;
				continue;
			}
		}

		if (char === '<') {
			const auto = /^<((?:https?|mailto):[^\s<>]+)>/i.exec(text.slice(i));
			const href = auto ? sanitizeLinkUrl(auto[1]) : null;
			if (auto && href) {
				flush();
				out.push(
					textNode(auto[1], addMark(state.marks, { type: 'link', attrs: { href, title: null } }))
				);
				i += auto[0].length;
				continue;
			}
		}

		if (char === '*' || char === '_' || char === '~') {
			let handled = false;
			for (const [delimiter, type] of DELIMITERS) {
				if (!text.startsWith(delimiter, i)) continue;
				const after = text[i + delimiter.length];
				if (after === undefined || /\s/.test(after)) continue;
				if (char === '_' && i > 0 && /[\p{L}\p{N}]/u.test(text[i - 1])) continue;
				const start = i + delimiter.length;
				const closer = scanner.closer(start, delimiter);
				if (closer === -1) continue;
				flush();
				parseInlineRange(
					text.slice(start, closer),
					{ ...inner, marks: addMark(state.marks, { type }) },
					out
				);
				i = closer + delimiter.length;
				handled = true;
				break;
			}
			if (handled) continue;
			// A run that opens nothing is text.
			let run = 0;
			while (text[i + run] === char) run++;
			write(text.slice(i, i + run));
			i += run;
			continue;
		}

		write(char);
		i++;
	}
	flush();
}

function sameMarks(a: MarkJSON[] | undefined, b: MarkJSON[] | undefined): boolean {
	const left = a ?? [];
	const right = b ?? [];
	return left.length === right.length && left.every((mark, index) => sameMark(mark, right[index]));
}

function parseInline(text: string, options: FromMarkdownOptions): MarkdownNode[] {
	const nodes: MarkdownNode[] = [];
	const triggers = options.mentionTriggers ?? DEFAULT_MENTION_TRIGGERS;
	parseInlineRange(text, { marks: [], options, triggers, depth: 0 }, nodes);
	// Join neighbours with the same marks, and drop a trailing hard break.
	const merged: MarkdownNode[] = [];
	for (const node of nodes) {
		const last = merged[merged.length - 1];
		if (last?.type === 'text' && node.type === 'text' && sameMarks(last.marks, node.marks)) {
			merged[merged.length - 1] = { ...last, text: (last.text ?? '') + (node.text ?? '') };
		} else if (node.type !== 'text' || node.text) {
			merged.push(node);
		}
	}
	while (merged.length && merged[merged.length - 1].type === 'hardBreak') merged.pop();
	return merged;
}

/** Reads Markdown into a composer value. */
export function fromMarkdown(markdown: string, options: FromMarkdownOptions = {}): MarkdownNode {
	const lines = markdown.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n');
	const content = parseBlocks(lines, options);
	return { type: 'doc', content: content.length ? content : [{ type: 'paragraph' }] };
}

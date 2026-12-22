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
		.replace(/^(\s*)([>#+-])(?=\s|$)/, '$1\\$2')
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

function serializeInline(nodes: MarkdownNode[], options: ToMarkdownOptions): string {
	let out = '';
	const active: MarkJSON[] = [];
	for (const node of nodes) {
		const marks = sortedMarks(node).filter((mark) => mark.type !== 'code');
		let keep = 0;
		while (keep < active.length && keep < marks.length && sameMark(active[keep], marks[keep])) {
			keep++;
		}
		while (active.length > keep) out += closeMark(active.pop() as MarkJSON);
		for (let i = keep; i < marks.length; i++) {
			out += openMark(marks[i]);
			active.push(marks[i]);
		}
		if (node.type === 'text') {
			const text = node.text ?? '';
			const code = node.marks?.some((mark) => mark.type === 'code');
			out += code ? codeSpan(text) : escapeText(text);
		} else {
			out += inlineLeaf(node, options);
		}
	}
	while (active.length) out += closeMark(active.pop() as MarkJSON);
	return out;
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
const FENCE = /^( {0,3})(`{3,}|~{3,})\s*([\w+-]*)[^`]*$/;
const QUOTE = /^ {0,3}> ?(.*)$/;

function isBlank(line: string): boolean {
	return line.trim() === '';
}

function startsBlock(line: string): boolean {
	return BULLET.test(line) || ORDERED.test(line) || FENCE.test(line) || QUOTE.test(line);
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

function parseBlocks(lines: string[], options: FromMarkdownOptions): MarkdownNode[] {
	const blocks: MarkdownNode[] = [];
	let i = 0;
	while (i < lines.length) {
		const line = lines[i];
		if (isBlank(line)) {
			i++;
			continue;
		}

		const fence = FENCE.exec(line);
		if (fence) {
			const [, pad, marker, language] = fence;
			const body: string[] = [];
			i++;
			while (i < lines.length) {
				const close = lines[i].trim();
				if (close.startsWith(marker[0].repeat(marker.length)) && /^(`+|~+)$/.test(close)) {
					i++;
					break;
				}
				body.push(dedent(lines[i], pad.length));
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
			const content = parseBlocks(inner, options);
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
				const content = parseBlocks(itemLines, options);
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

/** The end of the code span that starts at `from` (a run of backticks), or -1. */
function codeSpanEnd(text: string, from: number): { end: number; close: number; length: number } {
	let length = 0;
	while (text[from + length] === '`') length++;
	let i = from + length;
	while (i < text.length) {
		if (text[i] === '`') {
			let run = 0;
			while (text[i + run] === '`') run++;
			if (run === length) return { end: i + run, close: i, length };
			i += run;
		} else {
			i++;
		}
	}
	return { end: -1, close: -1, length };
}

/**
 * The start of the closing delimiter for an opening `delimiter` whose content starts at `from`,
 * or -1. It skips escapes, code spans and mentions, and it takes the last part of a longer run
 * (`***` closes `**` and then `*`).
 */
function findCloser(
	text: string,
	from: number,
	delimiter: string,
	triggers: readonly string[]
): number {
	const char = delimiter[0];
	let i = from;
	while (i < text.length) {
		const current = text[i];
		const mention = mentionAt(text, i, triggers);
		if (mention) {
			i = mention.end;
			continue;
		}
		if (current === '\\') {
			i += 2;
			continue;
		}
		if (current === '`') {
			const span = codeSpanEnd(text, i);
			i = span.end === -1 ? i + span.length : span.end;
			continue;
		}
		if (current === char) {
			let run = 0;
			while (text[i + run] === char) run++;
			const before = text[i - 1];
			const after = text[i + run];
			const closes =
				run >= delimiter.length &&
				i > from &&
				before !== undefined &&
				!/\s/.test(before) &&
				(char !== '_' || after === undefined || !/[\p{L}\p{N}]/u.test(after));
			if (closes) return i + run - delimiter.length;
			i += run;
			continue;
		}
		i++;
	}
	return -1;
}

/** The end of a bracketed label that starts at `from` (`[`), or -1. */
function bracketEnd(text: string, from: number): number {
	let depth = 0;
	for (let i = from; i < text.length; i++) {
		const char = text[i];
		if (char === '\\') {
			i++;
		} else if (char === '`') {
			const span = codeSpanEnd(text, i);
			if (span.end !== -1) i = span.end - 1;
		} else if (char === '[') {
			depth++;
		} else if (char === ']') {
			depth--;
			if (depth === 0) return i;
		}
	}
	return -1;
}

/** Reads `(url "title")` at `from`. */
function readDestination(
	text: string,
	from: number
): { url: string; title: string | null; end: number } | null {
	if (text[from] !== '(') return null;
	let i = from + 1;
	while (text[i] === ' ') i++;
	let url = '';
	if (text[i] === '<') {
		const close = text.indexOf('>', i);
		if (close === -1) return null;
		url = text.slice(i + 1, close);
		i = close + 1;
	} else {
		let depth = 0;
		while (i < text.length && !/\s/.test(text[i])) {
			if (text[i] === '\\' && i + 1 < text.length) {
				url += text[i + 1];
				i += 2;
				continue;
			}
			if (text[i] === '(') depth++;
			if (text[i] === ')') {
				if (depth === 0) break;
				depth--;
			}
			url += text[i];
			i++;
		}
	}
	while (text[i] === ' ') i++;
	let title: string | null = null;
	if (text[i] === '"' || text[i] === "'") {
		const quote = text[i];
		let j = i + 1;
		let value = '';
		while (j < text.length && text[j] !== quote) {
			if (text[j] === '\\' && j + 1 < text.length) {
				value += text[j + 1];
				j += 2;
				continue;
			}
			value += text[j];
			j++;
		}
		if (j >= text.length) return null;
		title = value;
		i = j + 1;
		while (text[i] === ' ') i++;
	}
	if (text[i] !== ')') return null;
	return { url: url.replace(/%3C/gi, '<').replace(/%3E/gi, '>'), title, end: i + 1 };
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
	let buffer = '';
	const flush = () => {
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
				buffer += next;
				i += 2;
				continue;
			}
		}

		if (char === '\n') {
			// Two spaces before a line break make a hard break; otherwise it is a soft break.
			const hard = / {2,}$/.test(buffer) || state.options.breaks;
			buffer = buffer.replace(/ +$/, '');
			if (hard) {
				flush();
				out.push({ type: 'hardBreak' });
			} else {
				buffer += ' ';
			}
			i++;
			continue;
		}

		if (char === '`') {
			const span = codeSpanEnd(text, i);
			if (span.end !== -1) {
				let code = text.slice(i + span.length, span.close).replace(/\n/g, ' ');
				if (/^ .*[^ ].* $/.test(code)) code = code.slice(1, -1);
				flush();
				// Code is literal: it keeps no other mark.
				out.push(textNode(code, [{ type: 'code' }]));
				i = span.end;
				continue;
			}
			buffer += text.slice(i, i + span.length);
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
			const close = bracketEnd(text, i + 1);
			const target = close === -1 ? null : readDestination(text, close + 1);
			if (target) {
				const src = sanitizeImageUrl(target.url);
				if (!src) {
					// An unsafe image keeps its text only.
					buffer += unescape(text.slice(i + 2, close));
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
			const close = bracketEnd(text, i);
			const target = close === -1 ? null : readDestination(text, close + 1);
			if (target && close > i + 1) {
				flush();
				const href = sanitizeLinkUrl(target.url);
				const marks = href
					? addMark(state.marks, { type: 'link', attrs: { href, title: target.title } })
					: state.marks;
				parseInlineRange(text.slice(i + 1, close), { ...state, marks }, out);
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
				const closer = findCloser(text, start, delimiter, state.triggers);
				if (closer === -1) continue;
				flush();
				parseInlineRange(
					text.slice(start, closer),
					{ ...state, marks: addMark(state.marks, { type }) },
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
			buffer += text.slice(i, i + run);
			i += run;
			continue;
		}

		buffer += char;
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
	parseInlineRange(text, { marks: [], options, triggers }, nodes);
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

#!/usr/bin/env node
// Removes the comments from the JavaScript of a `svelte-package` output: the `.js` modules and
// the scripts and markup of the `.svelte` components. The `.d.ts` files keep theirs, so the
// docs of the API still reach the editor of the consumer.
//
// Comments are most of the bytes of a component's source, and the bundler of the consumer
// keeps them in the unminified code it reads. They explain the code to whoever edits it, which
// happens in `src/`, not in `node_modules`.
//
// Kept: annotations that a tool reads (`@__PURE__`, `@vite-ignore`, `svelte-ignore`, ...) and
// legal comments. Each file is checked after the edit: its tokens must be the same as before,
// and a component must compile to the same tokens, on the client and on the server.
//
// Usage: node scripts/strip-dist-comments.mjs <dist directory>
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { tokenizer } from 'acorn';
import { parse, compile } from 'svelte/compiler';

const KEEP =
	/@__PURE__|#__PURE__|@__NO_SIDE_EFFECTS__|#__NO_SIDE_EFFECTS__|@vite-ignore|webpackIgnore|svelte-ignore|@license|@preserve|^!/;
const ACORN = { ecmaVersion: 'latest', sourceType: 'module', allowHashBang: true };

function files(dir) {
	return readdirSync(dir).flatMap((name) => {
		const path = join(dir, name);
		if (statSync(path).isDirectory()) return files(path);
		return /\.(js|svelte)$/.test(name) && !/\.(test|spec)\./.test(name) ? [path] : [];
	});
}

/** The comments of a script, as `{ start, end, block, text }`. */
function scriptComments(code) {
	const comments = [];
	const onComment = (block, text, start, end) => comments.push({ start, end, block, text });
	for (const token of tokenizer(code, { ...ACORN, onComment })) void token;
	return comments;
}

/** The tokens of a script, as text, comments left out. */
function tokensOf(code) {
	return Array.from(tokenizer(code, ACORN), (token) => code.slice(token.start, token.end));
}

const isBlank = (text) => /^[ \t]*$/.test(text);

/**
 * Removes `ranges` from `source`. A range alone on its lines goes with the lines; any other
 * goes with the blanks before it, and a block that spans lines leaves a line break, so that no
 * two tokens end up on one line that a line break kept apart (automatic semicolons). A range
 * with a `replacement` is swapped for it as is, blanks and lines untouched.
 */
function removeRanges(source, ranges) {
	let out = '';
	let cursor = 0;
	for (const { start, end, replacement } of [...ranges].sort((a, b) => a.start - b.start)) {
		if (start < cursor) continue;
		if (replacement !== undefined) {
			out += source.slice(cursor, start) + replacement;
			cursor = end;
			continue;
		}
		const lineStart = source.lastIndexOf('\n', start - 1) + 1;
		let lineEnd = source.indexOf('\n', end);
		if (lineEnd === -1) lineEnd = source.length;
		const alone =
			lineStart >= cursor &&
			isBlank(source.slice(lineStart, start)) &&
			isBlank(source.slice(end, lineEnd));
		if (alone) {
			out += source.slice(cursor, lineStart);
			cursor = Math.min(lineEnd + 1, source.length);
			continue;
		}
		let from = start;
		while (from > cursor && (source[from - 1] === ' ' || source[from - 1] === '\t')) from--;
		out += source.slice(cursor, from);
		const removed = source.slice(start, end);
		if (removed.includes('\n')) out += '\n';
		else if (from === start || !isBlank(source.slice(end, lineEnd))) out += ' ';
		cursor = end;
	}
	return out + source.slice(cursor);
}

const isMarkupComment = (node) => node?.type === 'Comment' && typeof node.start === 'number';

function removableMarkupComment(node) {
	const data = node.data.trim();
	return !data.startsWith('svelte-ignore') && !data.startsWith('@component');
}

/**
 * The HTML comments of the markup of a component, but for the ones that a tool reads.
 *
 * A comment splits the text around it into two nodes, and the compiler collapses the blanks of
 * each one on its own: `</div> <!-- a --> {x}` keeps two spaces where `</div> {x}` keeps one.
 * With `keepTextsApart`, a comment between two texts becomes an empty `<!---->` instead, which
 * the compiler drops just the same but which still keeps the texts apart.
 */
function markupComments(node, keepTextsApart, found = []) {
	if (!node || typeof node !== 'object') return found;
	if (Array.isArray(node)) {
		let textBefore = false;
		let removed = [];
		for (const child of node) {
			if (isMarkupComment(child) && removableMarkupComment(child)) {
				removed.push({ start: child.start, end: child.end });
				continue;
			}
			if (keepTextsApart && child?.type === 'Text' && textBefore) {
				for (const range of removed) range.replacement = '<!---->';
			}
			found.push(...removed);
			removed = [];
			textBefore = child?.type === 'Text';
			if (!isMarkupComment(child)) markupComments(child, keepTextsApart, found);
		}
		found.push(...removed);
		return found;
	}
	if (isMarkupComment(node)) {
		if (removableMarkupComment(node)) found.push({ start: node.start, end: node.end });
		return found;
	}
	for (const [key, value] of Object.entries(node)) {
		if (key === 'expression' || key === 'content' || key === 'metadata') continue;
		if (value && typeof value === 'object') markupComments(value, keepTextsApart, found);
	}
	return found;
}

function stripScript(code) {
	return removeRanges(
		code,
		scriptComments(code).filter((comment) => !KEEP.test(comment.text))
	);
}

function stripComponent(source, keepTextsApart) {
	const ast = parse(source, { modern: true });
	const ranges = (ast.comments ?? []).filter((comment) => !KEEP.test(comment.value));
	return removeRanges(source, [...ranges, ...markupComments(ast.fragment, keepTextsApart)]);
}

function sameTokens(a, b) {
	const x = tokensOf(a);
	const y = tokensOf(b);
	return x.length === y.length && x.every((token, index) => token === y[index]);
}

function sameComponent(before, after, filename) {
	for (const generate of ['client', 'server']) {
		const options = { filename, generate, dev: false };
		if (!sameTokens(compile(before, options).js.code, compile(after, options).js.code)) {
			return false;
		}
	}
	return true;
}

/**
 * The component without its comments, or `undefined` if that changes its code. Texts kept apart
 * cost an empty comment each, so that is only the fallback, for the components that need it.
 */
function strippedComponent(source, filename) {
	for (const keepTextsApart of [false, true]) {
		const stripped = stripComponent(source, keepTextsApart);
		if (sameComponent(source, stripped, filename)) return stripped;
	}
	return undefined;
}

// The cases that once changed the output, checked on every run before touching `dist`.
const FIXTURES = [
	// Two comments between two texts: removing both would join the texts (#196).
	'<div></div>\n\t<!-- one -->\n\t<!-- two -->\n\t{@html x}\n<p>a <!-- c --> b</p>'
];
for (const fixture of FIXTURES) {
	if (strippedComponent(fixture, 'Fixture.svelte') === undefined) {
		throw new Error(`strip-dist-comments: the fixture changed its code:\n${fixture}`);
	}
}

const dist = process.argv[2];
if (!dist) {
	console.error('usage: strip-dist-comments.mjs <dist directory>');
	process.exit(1);
}

let before = 0;
let after = 0;
for (const file of files(dist)) {
	const source = readFileSync(file, 'utf8');
	const component = file.endsWith('.svelte');
	let stripped = component ? strippedComponent(source, file) : stripScript(source);
	if (!component && !sameTokens(source, stripped)) stripped = undefined;
	if (stripped === undefined)
		throw new Error(`stripping the comments changed the code of ${relative(dist, file)}`);
	before += source.length;
	after += stripped.length;
	if (stripped !== source) writeFileSync(file, stripped);
}
const kb = (n) => `${(n / 1024).toFixed(0)} kB`;
console.log(`strip-dist-comments: ${kb(before)} -> ${kb(after)} of .js and .svelte in ${dist}`);

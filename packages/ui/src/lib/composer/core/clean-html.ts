/**
 * Removes each block from an `open` match to the first `close` after it. An `open` with no `close`
 * stays. When one has none, the later ones of the same kind have none too, so the text is not
 * searched again for them: the time grows with the length of the text, not with its square.
 */
function removeBlocks(html: string, open: RegExp, close: (kind: string) => RegExp): string {
	const unclosed = new Set<string>();
	let out = '';
	let at = 0;
	for (let start = open.exec(html); start; start = open.exec(html)) {
		const kind = (start[1] ?? '').toLowerCase();
		if (unclosed.has(kind)) continue;
		const end = close(kind);
		end.lastIndex = open.lastIndex;
		if (!end.test(html)) {
			unclosed.add(kind);
			continue;
		}
		out += html.slice(at, start.index);
		at = open.lastIndex = end.lastIndex;
	}
	return out + html.slice(at);
}

/** Removes each tag that starts with an `open` match and goes to the next `end` character. */
function removeTags(html: string, open: RegExp, end: string, after = ''): string {
	let out = '';
	let at = 0;
	let next = 0;
	for (let start = open.exec(html); start; start = open.exec(html)) {
		if (next < open.lastIndex) next = html.indexOf(end, open.lastIndex);
		if (next === -1) break;
		if (!html.startsWith(after, next + 1)) continue;
		out += html.slice(at, start.index);
		at = open.lastIndex = next + 1 + after.length;
	}
	return out + html.slice(at);
}

/**
 * Removes what a clean paste must not keep, before the schema reads the HTML: the comments,
 * the conditional blocks and the namespaced tags of a word processor (`<o:p>`), and style and
 * script elements. The schema then keeps only the nodes and marks that it knows.
 */
export function cleanPastedHTML(html: string): string {
	// The list markers of a word processor ("·", "1.") sit in a block for old browsers only.
	let out = removeBlocks(
		html,
		/<!(?:--)?\[if !supportLists\](?:--)?>/gi,
		() => /<!(?:--)?\[endif\](?:--)?>/gi
	);
	out = removeTags(out, /<!\[(?:end)?if/gi, ']', '>');
	out = removeBlocks(out, /<!--\[if/gi, () => /<!\[endif\]-->/gi);
	out = removeBlocks(out, /<!--/g, () => /-->/g);
	out = removeBlocks(
		out,
		/<(style|script|template|noscript)\b/gi,
		(name) => new RegExp(`</${name}\\s*>`, 'gi')
	);
	return removeTags(out, /<\/?[a-z]+:/gi, '>');
}

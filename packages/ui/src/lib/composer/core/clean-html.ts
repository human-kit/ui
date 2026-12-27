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

const BLOCKS =
	/^(ADDRESS|ARTICLE|ASIDE|BLOCKQUOTE|CAPTION|DD|DIV|DL|DT|FIGURE|FOOTER|H[1-6]|HEADER|HR|LI|MAIN|NAV|OL|P|SECTION|TABLE|TBODY|TD|TFOOT|TH|THEAD|TR|UL)$/;

/** Whether no content of the block of the node is on this side of it. */
function atBlockEdge(node: Node, root: Node, side: 'previousSibling' | 'nextSibling') {
	for (let at = node; at !== root; at = at.parentNode!) {
		let next = at[side];
		while (next?.nodeType === Node.TEXT_NODE && !/[^ \t\r\n\f]/.test(next.nodeValue!)) {
			next = next[side];
		}
		if (next) return BLOCKS.test(next.nodeName);
		if (BLOCKS.test(at.parentNode!.nodeName)) break;
	}
	return true;
}

/** Whether the styles of the pasted HTML keep the newlines of the text. Code keeps all of them. */
function keepsNewlines(node: Node) {
	if (node.parentElement?.closest('pre')) return false;
	for (let at = node.parentElement; at; at = at.parentElement) {
		if (at.style.whiteSpace) return /pre|break-spaces/.test(at.style.whiteSpace);
	}
	return false;
}

/**
 * HTML with `white-space: pre-wrap` keeps its newlines, which become line breaks. At each edge of
 * a block, one newline is not a line of the text, and neither is the indentation between tags.
 * The other blank lines, and the indentation of a line of text, are the author's.
 */
export function trimBlockNewlines(root: Element): void {
	const texts = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
	for (let node = texts.nextNode(); node; node = texts.nextNode()) {
		let value = node.nodeValue!.replace(/\r\n?/g, '\n');
		if (!value.includes('\n') || !keepsNewlines(node)) continue;
		const atStart = atBlockEdge(node, root, 'previousSibling');
		const atEnd = atBlockEdge(node, root, 'nextSibling');
		if (!atStart && !atEnd) continue;
		if (!/[^ \t\n\f]/.test(value)) {
			// Between two blocks, or with one newline, it is indentation.
			const newlines = value.split('\n').length - 1;
			value = (atStart && atEnd) || newlines === 1 ? '' : '\n'.repeat(newlines);
		}
		if (atStart) value = value.replace(/^[ \t\f]*\n/, '');
		if (atEnd) {
			value = value.replace(/\n[ \t\f]*$/, '');
			// The parser takes one newline more from the end of a block. A node after the text
			// keeps the newlines that stay.
			if (value.endsWith('\n')) {
				node.parentNode!.insertBefore(root.ownerDocument.createComment(''), node.nextSibling);
			}
		}
		node.nodeValue = value;
	}
}

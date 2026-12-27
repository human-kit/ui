/**
 * Removes what a clean paste must not keep, before the schema reads the HTML: the comments,
 * the conditional blocks and the namespaced tags of a word processor (`<o:p>`), and style and
 * script elements. The schema then keeps only the nodes and marks that it knows.
 */
export function cleanPastedHTML(html: string): string {
	return (
		html
			// The list markers of a word processor ("·", "1.") sit in a block for old browsers only.
			.replace(/<!(?:--)?\[if !supportLists\](?:--)?>[\s\S]*?<!(?:--)?\[endif\](?:--)?>/gi, '')
			.replace(/<!\[(?:end)?if[^\]]*\]>/gi, '')
			.replace(/<!--\[if[\s\S]*?<!\[endif\]-->/gi, '')
			.replace(/<!--[\s\S]*?-->/g, '')
			.replace(/<(style|script|template|noscript)\b[\s\S]*?<\/\1\s*>/gi, '')
			.replace(/<\/?[a-z]+:[^>]*>/gi, '')
	);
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
 * HTML with `white-space: pre-wrap` keeps its newlines, which become line breaks. The ones at the
 * start and at the end of a block, and the indentation between its tags, are not lines of the text.
 */
export function trimBlockNewlines(root: Element): void {
	const texts = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
	for (let node = texts.nextNode(); node; node = texts.nextNode()) {
		let value = node.nodeValue!;
		if (!/[\r\n]/.test(value) || !keepsNewlines(node)) continue;
		if (atBlockEdge(node, root, 'previousSibling')) {
			value = value.replace(/^[ \t\f]*[\r\n][ \t\r\n\f]*/, '');
		}
		if (atBlockEdge(node, root, 'nextSibling')) {
			value = value.replace(/[ \t\f]*[\r\n][ \t\r\n\f]*$/, '');
		}
		node.nodeValue = value;
	}
}

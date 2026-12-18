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

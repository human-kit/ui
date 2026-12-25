import type { Schema } from '../../internal/editor/model/index.js';

const SEPARATOR = ' | ';
const TABLE_TAG = /^(table|thead|tbody|tfoot|tr|td|th)\b/i;
/** The elements of a table that hold other elements, never text. */
const TABLE_PARTS = 'table, thead, tbody, tfoot, tr';
/** Blocks that a line of text cannot hold. */
const BLOCKS = 'ul, ol, dl, pre, blockquote, table, hr, h1, h2, h3, h4, h5, h6';
const LINES = 'p, div, br';

const readsTables = (schema: Schema) =>
	Object.values(schema.nodes).some((type) =>
		type.spec.parseDOM?.some((rule) => rule.tag && TABLE_TAG.test(rule.tag))
	);

const isEmpty = (cell: Element) =>
	!cell.textContent?.trim() && !cell.querySelector('*:not(br, p, div, span, font, b, i)');

/** Moves the content of a cell or a row to a new element, with its style: a style can be a mark. */
function moved(from: Element, name: string): HTMLElement {
	const to = from.ownerDocument.createElement(name);
	const css = (from as HTMLElement).style?.cssText;
	if (css) to.style.cssText = css;
	to.append(...from.childNodes);
	return to;
}

/** Puts the lines of a cell on one line. */
function joinLines(cell: Element) {
	for (const line of cell.querySelectorAll(LINES)) line.replaceWith(' ', ...line.childNodes, ' ');
}

/**
 * Turns each row of a table into a line of text, `A1 | B1`. The composer has no tables, and
 * without this the text of all the cells is one word. A row with one cell, or with a list or
 * another block in a cell, is often the layout of a page: its cells become blocks, one after the
 * other. It does nothing when the schema has its own tables.
 */
export function readTableRows(root: Element, schema: Schema): void {
	const rows = [...root.querySelectorAll('tr')];
	// A clipboard can hold only the cells: the root is then the row.
	if (root.nodeName === 'TR') rows.unshift(root as HTMLTableRowElement);
	if (!rows.length || readsTables(schema)) return;
	// The white space between those tags: the schema reads it as a line when the rows are gone.
	const parts = [...root.querySelectorAll(TABLE_PARTS)];
	if (root.matches(TABLE_PARTS)) parts.push(root);
	for (const part of parts) {
		for (const node of [...part.childNodes]) {
			if (node.nodeName === '#text' && !node.textContent!.trim()) node.remove();
		}
	}
	// The inner tables first.
	for (const row of rows.reverse()) {
		const cells = [...row.children].filter((cell) => /^T[DH]$/.test(cell.nodeName));
		while (cells.length && isEmpty(cells[cells.length - 1])) cells.pop();
		const filled = cells.filter((cell) => !isEmpty(cell));
		let blocks: HTMLElement[];
		if (filled.length < 2 || filled.some((cell) => cell.querySelector(BLOCKS))) {
			blocks = filled.map((cell) => moved(cell, 'div'));
		} else {
			const line = row.ownerDocument.createElement('p');
			cells.forEach((cell, i) => {
				joinLines(cell);
				if (i) line.append(SEPARATOR);
				line.append(moved(cell, 'span'));
			});
			blocks = [line];
		}
		row.replaceChildren(...blocks);
		if (row !== root) row.replaceWith(moved(row, 'div'));
	}
}

/** The writer of texts with separators, which the export and the copy of ranges share. */

/** Writes one line for each row of cells. It can reuse the list of cells. */
export function writer(separator: string, needsQuotes: (cell: string) => boolean) {
	const lines: string[] = [];
	return {
		push(row: readonly string[]) {
			let line = '';
			for (let c = 0; c < row.length; c++) {
				const cell = row[c];
				if (c) line += separator;
				line += needsQuotes(cell) ? `"${cell.replaceAll('"', '""')}"` : cell;
			}
			lines.push(line);
		},
		text(lineBreak: string) {
			// An empty last line reads as no line.
			if (lines.length && lines[lines.length - 1] === '') lines[lines.length - 1] = '""';
			return lines.join(lineBreak);
		}
	};
}

const TSV_QUOTES = /^"|[\t\r\n]/;
export const tsvWriter = () => writer('\t', (cell) => TSV_QUOTES.test(cell));

const FORMULA = /^[=+\-@\t\r]/;
// A number can start with a sign, and a sign does not make a formula in the text of a number.
const FORMULA_IN_NUMBER = /^[=@\t\r]/;
const NUMBER_TEXT = /^[+-]?(\d+([.,]\d+)*|[.,]\d+)([eE][+-]?\d+)?\s*%?$/;

/** A text with a `'` before it, when a spreadsheet can run it as a formula. */
export function neutralize(text: string, number: boolean): string {
	return (number ? FORMULA_IN_NUMBER : FORMULA).test(text) ? `'${text}` : text;
}

export const isNumberText = (text: string): boolean => NUMBER_TEXT.test(text);

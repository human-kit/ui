/** The cells of the first table of an HTML text, as a spreadsheet writes it to the clipboard. */
export function htmlCells(html: string): string[][] {
	if (!html) return [];
	// A document of its own: its scripts do not run, and it does not load images.
	const table = new DOMParser().parseFromString(html, 'text/html').querySelector('table');
	if (!table) return [];
	const out: string[][] = [];
	[...table.rows].forEach((row, r) => {
		const line = (out[r] ??= []);
		let c = 0;
		for (const cell of row.cells) {
			while (line[c] !== undefined) c++;
			for (const br of cell.querySelectorAll('br')) br.replaceWith('\n');
			const text = cell.textContent!.replace(/[ \t\r]*\n[ \t\r]*/g, '\n').trim();
			// A cell that covers more than one place leaves the other places empty.
			for (let y = 0; y < Math.max(1, cell.rowSpan); y++) {
				const target = (out[r + y] ??= []);
				for (let x = 0; x < cell.colSpan; x++) target[c + x] = x || y ? '' : text;
			}
			c += cell.colSpan;
		}
	});
	return out.slice(0, table.rows.length).map((line) => Array.from(line, (v) => v ?? ''));
}

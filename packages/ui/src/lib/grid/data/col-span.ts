/** The cells that a cell with `colSpan` covers, for the modules that read the cells of a row. */
type Spanning = { pin?: unknown; colSpan?: (row: never) => number };

/**
 * The number of columns that each column covers in a row: 0 for a covered column. `columns` are the columns
 * that show, in their order. A span does not cross from the pinned columns to the other ones.
 */
export function spansOf(columns: readonly Spanning[], row: unknown): number[] {
	const out = new Array<number>(columns.length).fill(0);
	for (let k = 0; k < columns.length;) {
		const column = columns[k];
		let n = column.colSpan ? Math.max(1, Math.floor(column.colSpan(row as never)) || 1) : 1;
		n = Math.min(n, columns.length - k);
		while (n > 1 && columns[k + n - 1].pin !== column.pin) n--;
		out[k] = n;
		k += n;
	}
	return out;
}

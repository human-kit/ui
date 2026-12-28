/** An Excel file of the grid with its formulas as formulas. */
import type { ColumnDef, PluginHost } from '../core.js';

export type FormulaDownloadOptions = {
	/** Without it, the label of the grid. `.xlsx` is added when it is not there. */
	fileName?: string;
	sheetName?: string;
	/** `false` gives the file only as the result. The default is `true`. */
	download?: boolean;
};

export async function downloadXlsx(
	host: PluginHost<unknown>,
	sheet: {
		xlsxColumns(fields: readonly string[], options: { indexes: Uint32Array }): readonly unknown[];
	},
	{ fileName, sheetName, download = true }: FormulaDownloadOptions = {}
): Promise<Blob> {
	const { xlsxBlob, xlsxSheet } = await import('../data/xlsx.js');
	const source = host.source();
	const columns = (host.grid.visibleColumns as readonly ColumnDef<unknown>[]).filter(
		(c) => c.kind !== 'selection'
	);
	// The rows of the view, in its order: a reference of a formula goes to the line of its row.
	const indexes: number[] = [];
	const rows: unknown[] = [];
	for (let p = 0; p < host.grid.count; p++) {
		const i = host.at(p);
		if (host.grid.isSectionAt(p) || i >= source.length) continue;
		indexes.push(i);
	}
	for (let i = 0; i < source.length; i++) rows.push(source.row(i));
	const made = sheet.xlsxColumns(
		columns.map((c) => c.accessorKey ?? c.id),
		{ indexes: Uint32Array.from(indexes) }
	);
	const blob = await xlsxBlob([
		xlsxSheet(rows, {
			name: sheetName,
			indexes: Uint32Array.from(indexes),
			freeze: { rows: 1 },
			rtl: host.geometry.rtl,
			columns: made.map((column, c) => ({
				...(column as object),
				header: columns[c].header ?? columns[c].textValue ?? columns[c].id
			})) as never
		})
	]);
	if (download) {
		const doc = host.root.ownerDocument;
		const link = doc.createElement('a');
		link.href = URL.createObjectURL(blob);
		const name = fileName ?? host.root.getAttribute('aria-label') ?? 'grid';
		link.download = /\.xlsx$/i.test(name) ? name : `${name}.xlsx`;
		link.click();
		setTimeout(() => URL.revokeObjectURL(link.href), 1000);
	}
	return blob;
}

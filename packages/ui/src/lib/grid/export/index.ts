/**
 * Export to CSV, Excel and PDF: `<Grid {exporting}>` and `grid.exports`. The files have what the grid
 * shows: the columns in their order, the header groups, the sort, the filters, the groups with their
 * totals, the pinned rows, the merged cells and the formats. The code that writes a file loads with the
 * first export, so a page that does not export does not load it.
 */
import type { PluginHooks, PluginHost } from '../core.js';
import type { PdfFont } from '../data/pdf-ttf.js';
import type { PdfOptions } from '../data/pdf.js';
import type { CellStyle, CellValue, XlsxPage, XlsxSheet } from '../data/xlsx.js';
import type { GridExportMessages } from './messages.js';

export { en as exportEn, es as exportEs } from './messages.js';
export type { GridExportMessages, CellValue as ExportValue, XlsxPage };

export type ExportStyle = Pick<CellStyle, 'bold' | 'italic' | 'color' | 'fill' | 'align'>;

type ValueOfRow<T, K> = T extends unknown ? (K extends keyof T ? T[K] : unknown) : never;
/**
 * A cell of an export. A check of `id` and `kind` gives the type of `value` and `row`. The cells of group,
 * total and footer lines have no row.
 */
export type ExportCell<T, I extends string = string> = {
	[K in I]:
		| { id: K; kind: 'row' | 'pinned'; row: T; value: ValueOfRow<T, K>; text: string }
		| {
				id: K;
				kind: 'group' | 'total' | 'footer';
				row: undefined;
				value: unknown;
				text: string;
		  };
}[I];

/** What one table of an export has. One sheet of a file of Excel, or one table of a PDF. */
export type ExportSheet<T, I extends string = string> = {
	/** The name of the sheet, or the title of the table of a PDF. */
	name?: string;
	/** `'shown'` (the default) has what the grid shows. `'raw'` has all the rows and columns, without formats. */
	data?: 'shown' | 'raw';
	/** `'selected'` has the selected rows and `'range'` the selected cells. */
	rows?: 'all' | 'selected' | 'range';
	/** Only these columns, in this order. */
	columns?: readonly I[];
	/** A line above the headers. */
	title?: string;
	/**
	 * Changes the value of a cell. Without a result, the cell stays as it is. A number for a number, or a
	 * date for a date, keeps the format of the column.
	 */
	cell?(cell: ExportCell<T, I>): CellValue | void;
	/** Changes the text of a header. */
	header?(column: { id: I; header: string }): string | void;
	/** The style of a cell, for Excel and PDF. */
	style?(cell: ExportCell<T, I>): ExportStyle | void;
};

export type ExportOptions<T, I extends string = string> = Omit<ExportSheet<T, I>, 'name'> & {
	/** Without it, the label of the grid. The extension is added when it is not there. */
	fileName?: string;
	/** `false` gives the file only as the result. The default is `true`. */
	download?: boolean;
	/** `false` leaves out the panel with the progress and the button to cancel. */
	progress?: boolean;
	signal?: AbortSignal;
	/** The part of the work that is done, from 0 to 1. */
	onProgress?(done: number): void;
};
export type CsvExportOptions<T, I extends string = string> = ExportOptions<T, I> & {
	/** The default is `;` when the locale of the grid writes a decimal comma, and `,` in the other locales. */
	separator?: ',' | ';' | '\t' | '|';
	/**
	 * `'plain'` (the default) has values that another program can read: numbers without symbols and without
	 * separators of thousands, with the decimal mark of the locale, and dates as `dates` says. `'shown'` has
	 * the texts of the grid.
	 */
	values?: 'plain' | 'shown';
	/**
	 * How plain values write dates: `'locale'` as the short date of the locale, or `'iso'` as `2024-03-09`.
	 * The default is `'locale'`, and `'iso'` for raw data.
	 */
	dates?: 'locale' | 'iso';
	/** A mark at the start that tells Excel that the file is UTF-8. The default is `true`. */
	bom?: boolean;
	/**
	 * A text that starts with `=`, `+`, `-` or `@` gets a `'` before it, so that a spreadsheet does not run
	 * it as a formula. The default is `true`.
	 */
	escapeFormulas?: boolean;
};
/** What only a sheet of Excel has. Each one is off until you give it. */
export type XlsxSheetExtras<T, I extends string = string> = {
	/**
	 * The formulas of cells and the calculated columns stay formulas in the file, with the value that they
	 * have now. A formula that reads a column which is not in the sheet stays a value.
	 */
	formulas?: boolean;
	/** `true` for the cell notes of the grid. A function gives the note of each cell. */
	notes?: boolean | ((cell: ExportCell<T, I>) => string | null | undefined | void);
	/** How the sheet prints. */
	page?: XlsxPage;
	/**
	 * Stops changes in the sheet. The cells of the columns in `editable` stay free. It prevents mistakes,
	 * and it is not a security control.
	 */
	protect?: boolean | { password?: string; editable?: readonly I[] };
};
export type XlsxExportOptions<T, I extends string = string> = ExportOptions<T, I> &
	XlsxSheetExtras<T, I> & {
		/**
		 * Sheets of the file, each with its own options on top of these ones. A sheet of `xlsxSheet` from
		 * `grid/data` can also be here, for other data.
		 */
		sheets?: readonly ((ExportSheet<T, I> & XlsxSheetExtras<T, I>) | XlsxSheet)[];
	};
export type PdfExportOptions<T, I extends string = string> = ExportOptions<T, I> &
	Pick<PdfOptions, 'pageSize' | 'orientation' | 'tagged'> & {
		/** A font from `pdfFont` of `grid/data`, for text that is not in the Latin alphabet. */
		font?: PdfFont;
		fallbackFonts?: readonly PdfFont[];
		/** Tables of the file, each with its own options on top of these ones. */
		sheets?: readonly ExportSheet<T, I>[];
	};
/** The options of each export of one grid: the prop `exportOptions`. */
export type GridExportDefaults<T, I extends string = string> = Omit<
	CsvExportOptions<T, I> & Omit<PdfExportOptions<T, I>, 'sheets'> & XlsxSheetExtras<T, I>,
	'signal' | 'onProgress' | 'download'
> & { messages?: Partial<GridExportMessages> };

export type ExportFormat = 'csv' | 'xlsx' | 'pdf';

/** `grid.exports`. Each method gives the file, or `null` when the user or `signal` cancels it. */
export type GridExportApi<T = unknown, I extends string = string> = {
	csv(options?: CsvExportOptions<T, I>): Promise<Blob | null>;
	xlsx(options?: XlsxExportOptions<T, I>): Promise<Blob | null>;
	pdf(options?: PdfExportOptions<T, I>): Promise<Blob | null>;
	/** Cancels the exports that run. */
	cancel(): void;
};

export function exporting<T>(host: PluginHost<T>): PluginHooks<T, { exports: GridExportApi<T> }> {
	/** The rows of the view before a module takes a page of them. */
	let full: Uint32Array | null = null;
	const running = new Set<AbortController>();

	async function run(
		format: ExportFormat,
		options: CsvExportOptions<T> & XlsxExportOptions<T> & Omit<PdfExportOptions<T>, 'sheets'> = {}
	) {
		const controller = new AbortController();
		const { signal } = options;
		const stop = () => controller.abort(signal!.reason);
		if (signal?.aborted) return null;
		signal?.addEventListener('abort', stop, { once: true });
		running.add(controller);
		try {
			const { runExport } = await import('./run.js');
			const defaults = (host.options() as { exportOptions?: GridExportDefaults<T> }).exportOptions;
			// The file writers do not need the type of the rows.
			const merged = { ...defaults, ...options } as unknown as Parameters<typeof runExport>[2];
			return await runExport(
				host as unknown as PluginHost<unknown>,
				format,
				merged,
				controller.signal,
				{ full, cancel: () => controller.abort() }
			);
		} finally {
			running.delete(controller);
			signal?.removeEventListener('abort', stop);
		}
	}
	const api: GridExportApi<T> = {
		csv: (options) => run('csv', options),
		xlsx: (options) => run('xlsx', options),
		pdf: (options) => run('pdf', options as never),
		cancel: () => running.forEach((c) => c.abort())
	};
	return {
		shape(view) {
			full = view;
			return view;
		},
		api: {
			get exports() {
				return api;
			}
		},
		destroy: api.cancel
	};
}

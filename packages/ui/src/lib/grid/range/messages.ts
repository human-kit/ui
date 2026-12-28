/** The messages of the cell ranges, in English and in Spanish. */
import type { GridRangeMessages } from '../core.js';

type Count = (n: number) => string;

/** The messages with the numbers as the locale writes them. */
export function rangeMessages(locale: string | undefined): GridRangeMessages {
	const format = new Intl.NumberFormat(locale);
	const spanish = !!locale?.toLowerCase().startsWith('es');
	const cells: Count = spanish
		? (n) => `${format.format(n)} ${n === 1 ? 'celda' : 'celdas'}`
		: (n) => `${format.format(n)} ${n === 1 ? 'cell' : 'cells'}`;
	const one = (n: number, singular: string, plural: string) => (n === 1 ? singular : plural);
	if (spanish)
		return {
			selected: (rows, columns, n) =>
				rows * columns === n
					? `${format.format(rows)} ${one(rows, 'fila', 'filas')} por ${format.format(columns)} ${one(columns, 'columna', 'columnas')} seleccionadas`
					: `${cells(n)} ${one(n, 'seleccionada', 'seleccionadas')}`,
			copied: (n) => `${cells(n)} ${one(n, 'copiada', 'copiadas')}`,
			cut: (n) => `${cells(n)} ${one(n, 'cortada', 'cortadas')}`,
			changed: (n) => `${cells(n)} ${one(n, 'modificada', 'modificadas')}`,
			skipped: (n, first) => `${cells(n)} sin cambios. ${first}`,
			outside: (n) => `${cells(n)} no ${one(n, 'entró', 'entraron')} en la tabla`,
			readonly: 'Esta celda no se puede modificar',
			noEditing: 'Esta tabla no se puede modificar',
			nothing: 'No hay nada para pegar'
		};
	return {
		selected: (rows, columns, n) =>
			rows * columns === n
				? `${format.format(rows)} ${one(rows, 'row', 'rows')} by ${format.format(columns)} ${one(columns, 'column', 'columns')} selected`
				: `${cells(n)} selected`,
		copied: (n) => `${cells(n)} copied`,
		cut: (n) => `${cells(n)} cut`,
		changed: (n) => `${cells(n)} changed`,
		skipped: (n, first) => `${cells(n)} not changed. ${first}`,
		outside: (n) => `${cells(n)} did not fit in the grid`,
		readonly: 'This cell cannot be changed',
		noEditing: 'This grid cannot be changed',
		nothing: 'Nothing to paste'
	};
}

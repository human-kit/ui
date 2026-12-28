/** The messages of server rows that groups do not have, in English and Spanish. */
export type GridServerMessages = {
	/** After a change of the query. */
	rows(count: number, text: string): string;
	allSelected: string;
	allSelectedExcept(count: number, text: string): string;
	/** A new filter ends a selection of "all except". */
	selectionCleared: string;
	/** After the server sends the columns of a pivot. */
	pivoted(count: number, text: string): string;
};

export const en: GridServerMessages = {
	rows: (count, text) => (count === 1 ? '1 row' : `${text} rows`),
	allSelected: 'All rows selected',
	allSelectedExcept: (count, text) => `All rows selected except ${text}`,
	selectionCleared: 'The selection of all rows ended with the new filter',
	pivoted: (count, text) =>
		count === 0 ? 'No pivot' : count === 1 ? 'Pivot: 1 column' : `Pivot: ${text} columns`
};

export const es: GridServerMessages = {
	rows: (count, text) => (count === 1 ? '1 fila' : `${text} filas`),
	allSelected: 'Todas las filas seleccionadas',
	allSelectedExcept: (count, text) => `Todas las filas seleccionadas menos ${text}`,
	selectionCleared: 'La selección de todas las filas terminó con el filtro nuevo',
	pivoted: (count, text) =>
		count === 0 ? 'Sin pivote' : count === 1 ? 'Pivote: 1 columna' : `Pivote: ${text} columnas`
};

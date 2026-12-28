export type GridFindMessages = {
	/** `n` of `count`, in the language of the grid. */
	matches(count: number): string;
	at(current: number, count: number, column: string): string;
	none: string;
	searching: string;
};

export const en: GridFindMessages = {
	matches: (n) => (n === 1 ? '1 match.' : `${n} matches.`),
	at: (i, n, column) => `Match ${i} of ${n}, column ${column}.`,
	none: 'No matches.',
	searching: 'Searching.'
};

export const es: GridFindMessages = {
	matches: (n) => (n === 1 ? '1 coincidencia.' : `${n} coincidencias.`),
	at: (i, n, column) => `Coincidencia ${i} de ${n}, columna ${column}.`,
	none: 'Sin coincidencias.',
	searching: 'Buscando.'
};

/** The texts of the status bar, in English and Spanish. */
export type GridStatusBarMessages = {
	label: string;
	rows: string;
	filtered: string;
	selected: string;
	count: string;
	sum: string;
	average: string;
	min: string;
	max: string;
};

export const en: GridStatusBarMessages = {
	label: 'Summary of the grid',
	rows: 'Rows',
	filtered: 'Filtered',
	selected: 'Selected',
	count: 'Count',
	sum: 'Sum',
	average: 'Average',
	min: 'Min',
	max: 'Max'
};

export const es: GridStatusBarMessages = {
	label: 'Resumen de la tabla',
	rows: 'Filas',
	filtered: 'Filtradas',
	selected: 'Seleccionadas',
	count: 'Recuento',
	sum: 'Suma',
	average: 'Promedio',
	min: 'Mín.',
	max: 'Máx.'
};

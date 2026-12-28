export type GridToolbarMessages = {
	toolbar: string;
	history: string;
	undo: string;
	redo: string;
	find: string;
	previous: string;
	next: string;
	/** The position of the match, next to the field. */
	position(current: number, count: number): string;
	quickFilter: string;
	clearFilters: string;
	groups: string;
	expandAll: string;
	collapseAll: string;
	columns: string;
	calculated: string;
	export: string;
	csv: string;
	xlsx: string;
	pdf: string;
	print: string;
	chart: string;
	/** The menu with the actions that do not fit in the row. */
	more: string;
	clearSearch: string;
};

export const en: GridToolbarMessages = {
	toolbar: 'Grid actions',
	history: 'History',
	undo: 'Undo',
	redo: 'Redo',
	find: 'Find',
	previous: 'Previous match',
	next: 'Next match',
	position: (i, n) => `${i} of ${n}`,
	quickFilter: 'Filter rows',
	clearFilters: 'Clear filters',
	groups: 'Groups',
	expandAll: 'Expand all',
	collapseAll: 'Collapse all',
	columns: 'Columns',
	calculated: 'Add a column',
	export: 'Export',
	csv: 'CSV file',
	xlsx: 'Excel file',
	pdf: 'PDF file',
	print: 'Print',
	chart: 'Chart',
	more: 'More actions',
	clearSearch: 'Clear the search'
};

export const es: GridToolbarMessages = {
	toolbar: 'Acciones de la grilla',
	history: 'Historial',
	undo: 'Deshacer',
	redo: 'Rehacer',
	find: 'Buscar',
	previous: 'Coincidencia anterior',
	next: 'Coincidencia siguiente',
	position: (i, n) => `${i} de ${n}`,
	quickFilter: 'Filtrar filas',
	clearFilters: 'Quitar filtros',
	groups: 'Grupos',
	expandAll: 'Expandir todo',
	collapseAll: 'Contraer todo',
	columns: 'Columnas',
	calculated: 'Agregar columna',
	export: 'Exportar',
	csv: 'Archivo CSV',
	xlsx: 'Archivo de Excel',
	pdf: 'Archivo PDF',
	print: 'Imprimir',
	chart: 'Gráfico',
	more: 'Más acciones',
	clearSearch: 'Borrar la búsqueda'
};

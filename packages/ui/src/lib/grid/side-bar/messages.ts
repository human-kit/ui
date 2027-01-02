/** The texts of the side bar, in English and Spanish. */
export type GridSideBarMessages = {
	panels: string;
	columns: string;
	filters: string;
	groups: string;
	pivot: string;
	chart: string;
	close: string;
	/** The button that closes a sheet on a phone. */
	done: string;
	resize: string;
	clearAll: string;
	filtered: string;
	advanced: string;
	expandAll: string;
	collapseAll: string;
};

export const en: GridSideBarMessages = {
	panels: 'Panels',
	columns: 'Columns',
	filters: 'Filters',
	groups: 'Groups',
	pivot: 'Pivot',
	chart: 'Chart',
	close: 'Close',
	done: 'Done',
	resize: 'Width of the panel',
	clearAll: 'Clear all filters',
	filtered: 'Filtered',
	advanced: 'Advanced filter',
	expandAll: 'Expand all',
	collapseAll: 'Collapse all'
};

export const es: GridSideBarMessages = {
	panels: 'Paneles',
	columns: 'Columnas',
	filters: 'Filtros',
	groups: 'Grupos',
	pivot: 'Dinámica',
	chart: 'Gráfico',
	close: 'Cerrar',
	done: 'Listo',
	resize: 'Ancho del panel',
	clearAll: 'Quitar todos los filtros',
	filtered: 'Con filtro',
	advanced: 'Filtro avanzado',
	expandAll: 'Expandir todo',
	collapseAll: 'Contraer todo'
};

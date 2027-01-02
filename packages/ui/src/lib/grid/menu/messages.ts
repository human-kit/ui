export type GridMenuMessages = {
	/** The name of the menu button of a column. */
	menu(name: string): string;
	sortAscending: string;
	sortDescending: string;
	sortAdd: string;
	sortClear: string;
	filter: string;
	filterClear: string;
	builder: string;
	groupBy(name: string): string;
	ungroup(name: string): string;
	pin: string;
	pinLeft: string;
	pinRight: string;
	pinNone: string;
	hide: string;
	moveLeft: string;
	moveRight: string;
	size: string;
	sizeAll: string;
	columns: string;
	reset: string;
	copy: string;
	copyHeaders: string;
	paste: string;
	edit: string;
	expandAll: string;
	collapseAll: string;
	/** The submenu of a grid with `exporting`. */
	export: string;
	chart: string;
	exportSelected: string;
	exportCells: string;
	/** The column chooser. */
	search: string;
	clearSearch: string;
	showAll: string;
	middle: string;
	noColumns: string;
	close: string;
	/** The button that closes a sheet on a phone. */
	done: string;
	/** In a sheet: back to the menu that has this one. */
	back: string;
};

export const en: GridMenuMessages = {
	menu: (name) => `Menu of ${name}`,
	sortAscending: 'Sort ascending',
	sortDescending: 'Sort descending',
	sortAdd: 'Add to the sort',
	sortClear: 'Clear sort',
	filter: 'Filter…',
	filterClear: 'Clear filter',
	builder: 'Filter builder…',
	groupBy: (name) => `Group by ${name}`,
	ungroup: (name) => `Ungroup ${name}`,
	pin: 'Pin column',
	pinLeft: 'Pin left',
	pinRight: 'Pin right',
	pinNone: 'No pin',
	hide: 'Hide column',
	moveLeft: 'Move left',
	moveRight: 'Move right',
	size: 'Size to content',
	sizeAll: 'Size all columns',
	columns: 'Choose columns…',
	reset: 'Reset',
	copy: 'Copy',
	copyHeaders: 'Copy with headers',
	paste: 'Paste',
	edit: 'Edit',
	expandAll: 'Expand all',
	collapseAll: 'Collapse all',
	export: 'Export',
	chart: 'Chart',
	exportSelected: 'Selected rows',
	exportCells: 'Selected cells',
	search: 'Search columns',
	clearSearch: 'Clear the search',
	showAll: 'Show all',
	middle: 'Not pinned',
	noColumns: 'No columns',
	close: 'Close',
	done: 'Done',
	back: 'Back'
};

export const es: GridMenuMessages = {
	menu: (name) => `Menú de ${name}`,
	sortAscending: 'Orden ascendente',
	sortDescending: 'Orden descendente',
	sortAdd: 'Agregar al orden',
	sortClear: 'Quitar orden',
	filter: 'Filtrar…',
	filterClear: 'Quitar filtro',
	builder: 'Constructor de filtros…',
	groupBy: (name) => `Agrupar por ${name}`,
	ungroup: (name) => `Desagrupar ${name}`,
	pin: 'Fijar columna',
	pinLeft: 'Fijar a la izquierda',
	pinRight: 'Fijar a la derecha',
	pinNone: 'Sin fijar',
	hide: 'Ocultar columna',
	moveLeft: 'Mover a la izquierda',
	moveRight: 'Mover a la derecha',
	size: 'Ajustar al contenido',
	sizeAll: 'Ajustar todas las columnas',
	columns: 'Elegir columnas…',
	reset: 'Restablecer',
	copy: 'Copiar',
	copyHeaders: 'Copiar con encabezados',
	paste: 'Pegar',
	edit: 'Editar',
	expandAll: 'Expandir todo',
	collapseAll: 'Contraer todo',
	export: 'Exportar',
	chart: 'Graficar',
	exportSelected: 'Filas seleccionadas',
	exportCells: 'Celdas seleccionadas',
	search: 'Buscar columnas',
	clearSearch: 'Borrar la búsqueda',
	showAll: 'Mostrar todas',
	middle: 'Sin fijar',
	noColumns: 'Sin columnas',
	close: 'Cerrar',
	done: 'Listo',
	back: 'Volver'
};

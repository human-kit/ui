/** The messages of groups, trees and details, in English and Spanish. */
import type { GridHierarchyMessages } from '../core.js';

export const en: GridHierarchyMessages = {
	expand: (name) => `Expand ${name}`,
	collapse: (name) => `Collapse ${name}`,
	total: (name) => `Total ${name}`,
	grandTotal: 'Total',
	group: 'Group',
	blank: '(Blank)',
	loading: 'Loading…',
	failed: 'Could not load the rows',
	retry: 'Retry',
	selectGroup: (name) => `Select group ${name}`,
	showDetail: (name) => `Show details of ${name}`,
	hideDetail: (name) => `Hide details of ${name}`,
	detail: (name) => `Details of ${name}`,
	groupedBy: (names) => `Rows grouped by ${names}`,
	ungrouped: 'Rows not grouped',
	expandedAll: 'All groups expanded',
	collapsedAll: 'All groups collapsed',
	groups: 'Row groups',
	addGroup: 'Add group',
	removeGroup: (name) => `Stop grouping by ${name}`,
	dropHere: 'Drag a column header here to group the rows',
	groupByColumn: (name) => `Group by ${name}`
};

export const es: GridHierarchyMessages = {
	expand: (name) => `Expandir ${name}`,
	collapse: (name) => `Contraer ${name}`,
	total: (name) => `Total ${name}`,
	grandTotal: 'Total',
	group: 'Grupo',
	blank: '(Vacío)',
	loading: 'Cargando…',
	failed: 'No se pudieron cargar las filas',
	retry: 'Reintentar',
	selectGroup: (name) => `Seleccionar el grupo ${name}`,
	showDetail: (name) => `Mostrar el detalle de ${name}`,
	hideDetail: (name) => `Ocultar el detalle de ${name}`,
	detail: (name) => `Detalle de ${name}`,
	groupedBy: (names) => `Filas agrupadas por ${names}`,
	ungrouped: 'Filas sin agrupar',
	expandedAll: 'Todos los grupos expandidos',
	collapsedAll: 'Todos los grupos contraídos',
	groups: 'Grupos de filas',
	addGroup: 'Agregar grupo',
	removeGroup: (name) => `Dejar de agrupar por ${name}`,
	dropHere: 'Arrastrar aquí un encabezado de columna para agrupar las filas',
	groupByColumn: (name) => `Agrupar por ${name}`
};

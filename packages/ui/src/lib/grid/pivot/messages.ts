import type { AggregateName } from '../data/aggregate.js';
import type { ShowPivotAs } from '../data/show-as.js';
import type { DatePart } from './model.js';

export type GridPivotMessages = {
	/** The name of the pivot view, from the name of the grid. */
	view(name: string): string;
	/** The name of the list of the source rows of a cell. */
	source(name: string): string;
	pivot: string;
	fields: string;
	search: string;
	noFields: string;
	rows: string;
	columns: string;
	values: string;
	filters: string;
	/** In an area without fields. */
	empty(area: string): string;
	addTo: string;
	add(field: string): string;
	options(field: string): string;
	move(field: string): string;
	remove: string;
	removeField(field: string): string;
	moveUp: string;
	moveDown: string;
	moveTo(area: string): string;
	/** Said after each change of the fields. */
	added(field: string, area: string, position: number, count: number): string;
	moved(field: string, area: string, position: number, count: number): string;
	removed(field: string, area: string): string;
	aggregate: string;
	showAs: string;
	along: string;
	alongRows: string;
	alongColumns: string;
	datePart: string;
	part: Record<DatePart, string>;
	/** A level with a date part, such as `Date (year)`. */
	level(field: string, part: string): string;
	quarter(n: number): string;
	week(week: number, year: number): string;
	fn: Record<AggregateName, string>;
	/** A value, such as `Sum of Total`. */
	measure(fn: AggregateName, field: string): string;
	rowCount: string;
	show: Record<ShowPivotAs | 'value', string>;
	shownAs(label: string, show: string): string;
	total: string;
	grandTotal: string;
	blank: string;
	totalRows: string;
	totalColumns: string;
	subtotalRows: string;
	subtotalColumns: string;
	apply: string;
	cancel: string;
	defer: string;
	pending: string;
	all: string;
	selected(count: number, total: number): string;
	selectAll: string;
	selectNone: string;
	valuesOf(field: string): string;
	noResults: string;
	computing: string;
	noValues: string;
	tooMany(columns: string, limit: string): string;
	noData: string;
	drill: string;
	drillTitle(cell: string): string;
	drillCount(count: string): string;
	close: string;
	done(rows: string, columns: string): string;
};

const percentEn: Record<ShowPivotAs | 'value', string> = {
	value: 'The value',
	percentOfTotal: '% of the grand total',
	percentOfRowTotal: '% of the row total',
	percentOfColumnTotal: '% of the column total',
	percentOfParent: '% of the parent row',
	difference: 'Difference from the previous one',
	percentDifference: '% difference from the previous one',
	runningTotal: 'Running total',
	percentRunningTotal: '% running total',
	rank: 'Rank (1 is the largest)'
};

export const en: GridPivotMessages = {
	view: (name) => `${name}, pivot`,
	source: (name) => `${name}, source rows`,
	pivot: 'Pivot mode',
	fields: 'Fields',
	search: 'Search fields',
	noFields: 'No field matches',
	rows: 'Rows',
	columns: 'Columns',
	values: 'Values',
	filters: 'Filters',
	empty: (area) => `No fields in ${area}. Drag a field here, or use its menu.`,
	addTo: 'Add to',
	add: (field) => `Add ${field}`,
	options: (field) => `Options of ${field}`,
	move: (field) => `Move ${field}`,
	remove: 'Remove',
	removeField: (field) => `Remove ${field}`,
	moveUp: 'Move up',
	moveDown: 'Move down',
	moveTo: (area) => `Move to ${area}`,
	added: (field, area, position, count) => `${field} added to ${area}, ${position} of ${count}`,
	moved: (field, area, position, count) => `${field} moved to ${area}, ${position} of ${count}`,
	removed: (field, area) => `${field} removed from ${area}`,
	aggregate: 'Summarize by',
	showAs: 'Show as',
	along: 'Compare along',
	alongRows: 'Rows',
	alongColumns: 'Columns',
	datePart: 'Group dates by',
	part: { year: 'Year', quarter: 'Quarter', month: 'Month', week: 'Week', day: 'Day' },
	level: (field, part) => `${field} (${part.toLowerCase()})`,
	quarter: (n) => `Q${n}`,
	week: (week, year) => `W${week} ${year}`,
	fn: {
		sum: 'Sum',
		avg: 'Average',
		min: 'Minimum',
		max: 'Maximum',
		count: 'Count',
		first: 'First',
		last: 'Last'
	},
	measure: (fn, field) => `${en.fn[fn]} of ${field}`,
	rowCount: 'Count of rows',
	show: percentEn,
	shownAs: (label, show) => `${label} (${show.toLowerCase()})`,
	total: 'Total',
	grandTotal: 'Grand total',
	blank: '(Blank)',
	totalRows: 'Grand total row',
	totalColumns: 'Grand total column',
	subtotalRows: 'Totals in group rows',
	subtotalColumns: 'Total column of each group',
	apply: 'Apply',
	cancel: 'Cancel',
	defer: 'Apply changes later',
	pending: 'Changes to apply',
	all: 'All',
	selected: (count, total) => `${count} of ${total}`,
	selectAll: 'Select all',
	selectNone: 'Clear',
	valuesOf: (field) => `Values of ${field}`,
	noResults: 'No values',
	computing: 'Calculating the pivot…',
	noValues: 'Add a field to Values, Rows or Columns.',
	tooMany: (columns, limit) =>
		`This pivot has ${columns} columns, and the limit is ${limit}. Move a field from Columns to Rows, group dates by a larger part, or add a filter.`,
	noData: 'No rows pass the filters.',
	drill: 'Show the source rows',
	drillTitle: (cell) => `Source rows: ${cell}`,
	drillCount: (count) => `${count} rows`,
	close: 'Close',
	done: (rows, columns) => `Pivot ready: ${rows} rows and ${columns} columns`
};

export const es: GridPivotMessages = {
	view: (name) => `${name}, tabla dinámica`,
	source: (name) => `${name}, filas de origen`,
	pivot: 'Tabla dinámica',
	fields: 'Campos',
	search: 'Buscar campos',
	noFields: 'Ningún campo coincide',
	rows: 'Filas',
	columns: 'Columnas',
	values: 'Valores',
	filters: 'Filtros',
	empty: (area) => `No hay campos en ${area}. Se puede arrastrar un campo aquí o usar su menú.`,
	addTo: 'Agregar a',
	add: (field) => `Agregar ${field}`,
	options: (field) => `Opciones de ${field}`,
	move: (field) => `Mover ${field}`,
	remove: 'Quitar',
	removeField: (field) => `Quitar ${field}`,
	moveUp: 'Subir',
	moveDown: 'Bajar',
	moveTo: (area) => `Mover a ${area}`,
	added: (field, area, position, count) => `${field} se agregó a ${area}, ${position} de ${count}`,
	moved: (field, area, position, count) => `${field} pasó a ${area}, ${position} de ${count}`,
	removed: (field, area) => `${field} se quitó de ${area}`,
	aggregate: 'Resumir con',
	showAs: 'Mostrar como',
	along: 'Comparar por',
	alongRows: 'Filas',
	alongColumns: 'Columnas',
	datePart: 'Agrupar fechas por',
	part: { year: 'Año', quarter: 'Trimestre', month: 'Mes', week: 'Semana', day: 'Día' },
	level: (field, part) => `${field} (${part.toLowerCase()})`,
	quarter: (n) => `T${n}`,
	week: (week, year) => `S${week} ${year}`,
	fn: {
		sum: 'Suma',
		avg: 'Promedio',
		min: 'Mínimo',
		max: 'Máximo',
		count: 'Recuento',
		first: 'Primero',
		last: 'Último'
	},
	measure: (fn, field) => `${es.fn[fn]} de ${field}`,
	rowCount: 'Recuento de filas',
	show: {
		value: 'El valor',
		percentOfTotal: '% del total general',
		percentOfRowTotal: '% del total de la fila',
		percentOfColumnTotal: '% del total de la columna',
		percentOfParent: '% de la fila superior',
		difference: 'Diferencia con el anterior',
		percentDifference: '% de diferencia con el anterior',
		runningTotal: 'Total acumulado',
		percentRunningTotal: '% del total acumulado',
		rank: 'Posición (1 es el mayor)'
	},
	shownAs: (label, show) => `${label} (${show.toLowerCase()})`,
	total: 'Total',
	grandTotal: 'Total general',
	blank: '(Vacío)',
	totalRows: 'Fila de total general',
	totalColumns: 'Columna de total general',
	subtotalRows: 'Totales en las filas de grupo',
	subtotalColumns: 'Columna de total de cada grupo',
	apply: 'Aplicar',
	cancel: 'Cancelar',
	defer: 'Aplicar los cambios después',
	pending: 'Cambios sin aplicar',
	all: 'Todos',
	selected: (count, total) => `${count} de ${total}`,
	selectAll: 'Seleccionar todo',
	selectNone: 'Borrar',
	valuesOf: (field) => `Valores de ${field}`,
	noResults: 'No hay valores',
	computing: 'Calculando la tabla dinámica…',
	noValues: 'Falta agregar un campo a Valores, Filas o Columnas.',
	tooMany: (columns, limit) =>
		`Esta tabla tendría ${columns} columnas y el límite es ${limit}. Se puede pasar un campo de Columnas a Filas, agrupar las fechas por una parte mayor o agregar un filtro.`,
	noData: 'Ninguna fila pasa los filtros.',
	drill: 'Ver las filas de origen',
	drillTitle: (cell) => `Filas de origen: ${cell}`,
	drillCount: (count) => `${count} filas`,
	close: 'Cerrar',
	done: (rows, columns) => `Tabla lista: ${rows} filas y ${columns} columnas`
};

export const pivotWords = (
	locale: string | undefined,
	own?: Partial<GridPivotMessages>
): GridPivotMessages => ({ ...(locale?.toLowerCase().startsWith('es') ? es : en), ...own });

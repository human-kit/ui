/** The texts of the charts of a grid. Replace some of them with `chartMessages`. */
export type GridChartMessages = {
	chart: string;
	/** The names of the controls. */
	type: string;
	source: string;
	category: string;
	series: string;
	aggregate: string;
	title: string;
	categoryTitle: string;
	valueTitle: string;
	legend: string;
	stacked: string;
	horizontal: string;
	lines: string;
	crossFilter: string;
	settings: string;
	table: string;
	download: string;
	svg: string;
	png: string;
	close: string;
	types: Record<'bar' | 'line' | 'area' | 'pie' | 'donut' | 'scatter' | 'combined', string>;
	sources: Record<'auto' | 'rows' | 'range' | 'groups' | 'pivot', string>;
	aggregates: Record<'auto' | 'sum' | 'avg' | 'min' | 'max' | 'count', string>;
	/** The name of the series that counts the rows. */
	count: string;
	blank: string;
	other: string;
	yes: string;
	no: string;
	/** The accessible name of a chart without a title. */
	of(value: string, category: string): string;
	/** The value of a series with its aggregate, such as `Average of Price`. */
	measure(aggregate: 'sum' | 'avg' | 'min' | 'max' | 'count', column: string): string;
	quarter(quarter: number, year: number): string;
	/** The states without a chart. */
	empty: string;
	needRange: string;
	needGroups: string;
	needPivot: string;
	/** The notices about data that the chart reduces. */
	top(shown: string, total: string): string;
	first(shown: string, total: string): string;
	other8(count: string): string;
	grouped(unit: 'week' | 'month' | 'quarter' | 'year'): string;
	bins: string;
	sampled(shown: string, total: string): string;
	moreSeries(shown: string, total: string): string;
	partial: string;
};

export const en: GridChartMessages = {
	chart: 'Chart',
	type: 'Chart type',
	source: 'Data',
	category: 'Categories',
	series: 'Series',
	aggregate: 'Summary',
	title: 'Title',
	categoryTitle: 'Category axis title',
	valueTitle: 'Value axis title',
	legend: 'Legend',
	stacked: 'Stacked',
	horizontal: 'Horizontal bars',
	lines: 'Show as lines',
	crossFilter: 'Click filters the grid',
	settings: 'Settings',
	table: 'Data table',
	download: 'Download',
	svg: 'SVG image',
	png: 'PNG image',
	close: 'Close',
	types: {
		bar: 'Bar',
		line: 'Line',
		area: 'Area',
		pie: 'Pie',
		donut: 'Donut',
		scatter: 'Scatter',
		combined: 'Bar and line'
	},
	sources: {
		auto: 'Automatic',
		rows: 'All filtered rows',
		range: 'Selected cells',
		groups: 'Groups',
		pivot: 'Pivot'
	},
	aggregates: {
		auto: 'Automatic',
		sum: 'Sum',
		avg: 'Average',
		min: 'Minimum',
		max: 'Maximum',
		count: 'Count'
	},
	count: 'Count of rows',
	blank: '(Blank)',
	other: 'Other',
	yes: 'Yes',
	no: 'No',
	of: (value, category) => `${value} by ${category}`,
	measure: (aggregate, column) =>
		`${{ sum: 'Sum', avg: 'Average', min: 'Minimum', max: 'Maximum', count: 'Count' }[aggregate]} of ${column}`,
	quarter: (quarter, year) => `Q${quarter} ${year}`,
	empty: 'There is no data for a chart.',
	needRange: 'Select two or more cells to make a chart of them.',
	needGroups: 'Group the rows to make a chart of the groups.',
	needPivot: 'Turn the pivot on to make a chart of it.',
	top: (shown, total) => `The ${shown} largest of ${total} categories.`,
	first: (shown, total) => `The first ${shown} of ${total} categories.`,
	other8: (count) => `"Other" has ${count} categories.`,
	grouped: (unit) => `The dates are grouped by ${unit}.`,
	bins: 'The numbers are grouped in equal intervals.',
	sampled: (shown, total) => `${shown} of ${total} points show.`,
	moreSeries: (shown, total) => `The first ${shown} of ${total} series.`,
	partial: 'Only the rows that are loaded.'
};

export const es: GridChartMessages = {
	chart: 'Gráfico',
	type: 'Tipo de gráfico',
	source: 'Datos',
	category: 'Categorías',
	series: 'Series',
	aggregate: 'Resumen',
	title: 'Título',
	categoryTitle: 'Título del eje de categorías',
	valueTitle: 'Título del eje de valores',
	legend: 'Leyenda',
	stacked: 'Apilado',
	horizontal: 'Barras horizontales',
	lines: 'Mostrar como líneas',
	crossFilter: 'Un clic filtra la tabla',
	settings: 'Ajustes',
	table: 'Tabla de datos',
	download: 'Descargar',
	svg: 'Imagen SVG',
	png: 'Imagen PNG',
	close: 'Cerrar',
	types: {
		bar: 'Barras',
		line: 'Líneas',
		area: 'Área',
		pie: 'Circular',
		donut: 'Anillo',
		scatter: 'Dispersión',
		combined: 'Barras y líneas'
	},
	sources: {
		auto: 'Automático',
		rows: 'Todas las filas filtradas',
		range: 'Celdas seleccionadas',
		groups: 'Grupos',
		pivot: 'Tabla dinámica'
	},
	aggregates: {
		auto: 'Automático',
		sum: 'Suma',
		avg: 'Promedio',
		min: 'Mínimo',
		max: 'Máximo',
		count: 'Recuento'
	},
	count: 'Cantidad de filas',
	blank: '(En blanco)',
	other: 'Otros',
	yes: 'Sí',
	no: 'No',
	of: (value, category) => `${value} por ${category}`,
	measure: (aggregate, column) =>
		`${{ sum: 'Suma', avg: 'Promedio', min: 'Mínimo', max: 'Máximo', count: 'Recuento' }[aggregate]} de ${column}`,
	quarter: (quarter, year) => `T${quarter} ${year}`,
	empty: 'No hay datos para un gráfico.',
	needRange: 'Seleccione dos o más celdas para graficarlas.',
	needGroups: 'Agrupe las filas para graficar los grupos.',
	needPivot: 'Active la tabla dinámica para graficarla.',
	top: (shown, total) => `Las ${shown} categorías más grandes de ${total}.`,
	first: (shown, total) => `Las primeras ${shown} categorías de ${total}.`,
	other8: (count) => `"Otros" reúne ${count} categorías.`,
	grouped: (unit) =>
		`Las fechas se agrupan por ${{ week: 'semana', month: 'mes', quarter: 'trimestre', year: 'año' }[unit]}.`,
	bins: 'Los números se agrupan en intervalos iguales.',
	sampled: (shown, total) => `Se muestran ${shown} de ${total} puntos.`,
	moreSeries: (shown, total) => `Las primeras ${shown} series de ${total}.`,
	partial: 'Solo las filas cargadas.'
};

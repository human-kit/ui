export type GridFilterMessages = {
	filter(name: string): string;
	filtered: string;
	filterOf(name: string): string;
	results(n: number, text?: string): string;
	noResults: string;
	clearFilters: string;
	clear: string;
	apply: string;
	reset: string;
	close: string;
	/** The button that closes a sheet on a phone. */
	done: string;
	condition: string;
	value: string;
	from: string;
	to: string;
	addCondition: string;
	removeCondition: string;
	match: string;
	and: string;
	or: string;
	search: string;
	clearSearch: string;
	selectAll: string;
	/** The buttons of a search in the list of values. */
	onlyResults: string;
	addResults: string;
	blanks: string;
	noValues: string;
	loading: string;
	yes: string;
	no: string;
	any: string;
	selected(n: number, text?: string): string;
	builder: string;
	column: string;
	addRule: string;
	addGroup: string;
	removeRule: string;
	removeGroup: string;
	not: string;
	allOf: string;
	anyOf: string;
	noRules: string;
	quickRule: string;
	operators: Record<string, string>;
};

export const en: GridFilterMessages = {
	filter: (name) => `Filter ${name}`,
	filtered: 'filtered',
	filterOf: (name) => `Filter of ${name}`,
	results: (n, t = `${n}`) => (n === 1 ? '1 result.' : `${t} results.`),
	noResults: 'No results',
	clearFilters: 'Clear filters',
	clear: 'Clear',
	apply: 'Apply',
	reset: 'Reset',
	close: 'Close',
	done: 'Done',
	condition: 'Condition',
	value: 'Value',
	from: 'From',
	to: 'To',
	addCondition: 'Add condition',
	removeCondition: 'Remove condition',
	match: 'Match',
	and: 'And',
	or: 'Or',
	search: 'Search',
	clearSearch: 'Clear the search',
	selectAll: 'Select all',
	onlyResults: 'Only these results',
	addResults: 'Add these results',
	blanks: '(Blanks)',
	noValues: 'No values',
	loading: 'Loading values…',
	yes: 'Yes',
	no: 'No',
	any: 'All',
	selected: (n, t = `${n}`) => `${t} selected`,
	builder: 'Filter builder',
	column: 'Column',
	addRule: 'Add condition',
	addGroup: 'Add group',
	removeRule: 'Remove condition',
	removeGroup: 'Remove group',
	not: 'Not',
	allOf: 'All of',
	anyOf: 'Any of',
	noRules: 'No conditions',
	quickRule: 'Text in any column',
	operators: {
		contains: 'contains',
		notContains: 'does not contain',
		equals: 'is',
		notEquals: 'is not',
		startsWith: 'starts with',
		endsWith: 'ends with',
		'=': 'equals',
		'!=': 'does not equal',
		'<': 'less than',
		'<=': 'at most',
		'>': 'greater than',
		'>=': 'at least',
		between: 'between',
		in: 'is any of',
		notIn: 'is none of',
		blank: 'is blank',
		notBlank: 'is not blank',
		on: 'is',
		before: 'is before',
		after: 'is after',
		from: 'is on or after',
		until: 'is on or before'
	}
};

export const es: GridFilterMessages = {
	filter: (name) => `Filtrar ${name}`,
	filtered: 'filtrada',
	filterOf: (name) => `Filtro de ${name}`,
	results: (n, t = `${n}`) => (n === 1 ? '1 resultado.' : `${t} resultados.`),
	noResults: 'Sin resultados',
	clearFilters: 'Quitar filtros',
	clear: 'Borrar',
	apply: 'Aplicar',
	reset: 'Restablecer',
	close: 'Cerrar',
	done: 'Listo',
	condition: 'Condición',
	value: 'Valor',
	from: 'Desde',
	to: 'Hasta',
	addCondition: 'Agregar condición',
	removeCondition: 'Quitar condición',
	match: 'Coincidencia',
	and: 'Y',
	or: 'O',
	search: 'Buscar',
	clearSearch: 'Borrar la búsqueda',
	selectAll: 'Seleccionar todo',
	onlyResults: 'Solo estos resultados',
	addResults: 'Agregar estos resultados',
	blanks: '(Vacíos)',
	noValues: 'Sin valores',
	loading: 'Cargando valores…',
	yes: 'Sí',
	no: 'No',
	any: 'Todos',
	selected: (n, t = `${n}`) => (n === 1 ? '1 elegido' : `${t} elegidos`),
	builder: 'Constructor de filtros',
	column: 'Columna',
	addRule: 'Agregar condición',
	addGroup: 'Agregar grupo',
	removeRule: 'Quitar condición',
	removeGroup: 'Quitar grupo',
	not: 'No',
	allOf: 'Todas',
	anyOf: 'Alguna',
	noRules: 'Sin condiciones',
	quickRule: 'Texto en cualquier columna',
	operators: {
		contains: 'contiene',
		notContains: 'no contiene',
		equals: 'es',
		notEquals: 'no es',
		startsWith: 'empieza con',
		endsWith: 'termina con',
		'=': 'es igual a',
		'!=': 'es distinto de',
		'<': 'es menor que',
		'<=': 'es como máximo',
		'>': 'es mayor que',
		'>=': 'es como mínimo',
		between: 'está entre',
		in: 'es alguno de',
		notIn: 'no es ninguno de',
		blank: 'está vacío',
		notBlank: 'no está vacío',
		on: 'es',
		before: 'es antes de',
		after: 'es después de',
		from: 'es desde',
		until: 'es hasta'
	}
};

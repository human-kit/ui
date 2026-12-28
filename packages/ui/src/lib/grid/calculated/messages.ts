export type GridCalculatedMessages = {
	/** The items of the menu of a column. */
	add: string;
	edit: string;
	remove: string;
	addTitle: string;
	editTitle: string;
	name: string;
	expression: string;
	/** Under the field of the expression. */
	hint: string;
	insertColumn: string;
	insertFunction: string;
	format: string;
	auto: string;
	number: string;
	integer: string;
	percent: string;
	currency: string;
	text: string;
	decimals: string;
	currencyCode: string;
	total: string;
	none: string;
	sum: string;
	avg: string;
	min: string;
	max: string;
	count: string;
	preview: (value: string) => string;
	nameRequired: string;
	nameTaken: string;
	expressionRequired: string;
	circular: string;
	/** An error of the expression, at a position from 1. */
	syntax: (message: string, at: number) => string;
	save: string;
	cancel: string;
	added: (name: string) => string;
	saved: (name: string) => string;
	removed: (name: string) => string;
	calculated: string;
	noColumn: string;
};

export const en: GridCalculatedMessages = {
	add: 'Add calculated column…',
	edit: 'Edit calculated column…',
	remove: 'Remove column',
	addTitle: 'Add a calculated column',
	editTitle: 'Edit the calculated column',
	name: 'Name',
	expression: 'Expression',
	hint: 'Type [ to pick a column. Example: [Price] * [Units]',
	insertColumn: 'Insert a column',
	insertFunction: 'Insert a function',
	format: 'Format',
	auto: 'Automatic',
	number: 'Number',
	integer: 'Whole number',
	percent: 'Percent',
	currency: 'Currency',
	text: 'Text',
	decimals: 'Decimals',
	currencyCode: 'Currency code',
	total: 'Total of each group',
	none: 'None',
	sum: 'Sum',
	avg: 'Average',
	min: 'Smallest',
	max: 'Largest',
	count: 'Count',
	preview: (value) => `First row: ${value}`,
	nameRequired: 'Give the column a name.',
	nameTaken: 'A different column has this name.',
	expressionRequired: 'Write an expression.',
	circular: 'The expression reads its own column.',
	syntax: (message, at) => `${message} (position ${at}).`,
	save: 'Save',
	cancel: 'Cancel',
	added: (name) => `Column ${name} added`,
	saved: (name) => `Column ${name} saved`,
	removed: (name) => `Column ${name} removed`,
	calculated: 'Calculated column',
	noColumn: 'No column has this name.'
};

/** The errors of the formulas are in English: these are their Spanish texts. */
function spanish(message: string): string {
	if (message.startsWith('The formula stops')) return 'La fórmula está incompleta';
	const [, kind, name] = /^(Unknown field|Unknown function|Unexpected) "(.*)"$/.exec(message) ?? [];
	if (kind === 'Unknown field') return `No existe la columna "${name}"`;
	if (kind === 'Unknown function') return `No existe la función "${name}"`;
	if (kind === 'Unexpected') return `"${name}" no va en ese lugar`;
	const count = /^(\w+) takes (\d+)(?: to (\d+))? arguments$/.exec(message);
	if (count)
		return `${count[1]} necesita ${count[2]}${count[3] ? ` a ${count[3]}` : ''} argumentos`;
	return 'La expresión no es válida';
}

export const es: GridCalculatedMessages = {
	add: 'Agregar columna calculada…',
	edit: 'Editar columna calculada…',
	remove: 'Quitar columna',
	addTitle: 'Agregar una columna calculada',
	editTitle: 'Editar la columna calculada',
	name: 'Nombre',
	expression: 'Expresión',
	hint: 'Con [ se elige una columna. Ejemplo: [Precio] * [Unidades]',
	insertColumn: 'Insertar una columna',
	insertFunction: 'Insertar una función',
	format: 'Formato',
	auto: 'Automático',
	number: 'Número',
	integer: 'Número entero',
	percent: 'Porcentaje',
	currency: 'Moneda',
	text: 'Texto',
	decimals: 'Decimales',
	currencyCode: 'Código de moneda',
	total: 'Total de cada grupo',
	none: 'Ninguno',
	sum: 'Suma',
	avg: 'Promedio',
	min: 'Mínimo',
	max: 'Máximo',
	count: 'Cantidad',
	preview: (value) => `Primera fila: ${value}`,
	nameRequired: 'La columna necesita un nombre.',
	nameTaken: 'Otra columna tiene este nombre.',
	expressionRequired: 'Falta la expresión.',
	circular: 'La expresión lee su propia columna.',
	syntax: (message, at) => `${spanish(message)} (posición ${at}).`,
	save: 'Guardar',
	cancel: 'Cancelar',
	added: (name) => `Columna ${name} agregada`,
	saved: (name) => `Columna ${name} guardada`,
	removed: (name) => `Columna ${name} quitada`,
	calculated: 'Columna calculada',
	noColumn: 'Ninguna columna tiene este nombre.'
};

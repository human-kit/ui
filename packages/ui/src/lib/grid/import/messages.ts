export type GridImportMessages = {
	/** The text of the button and the title of the dialog. */
	title: string;
	drop: string;
	dropping: string;
	paste: string;
	reading: string;
	checking: string;
	sheet: string;
	headerRow: string;
	row(n: number): string;
	noHeader: string;
	field: string;
	source: string;
	sample: string;
	skip: string;
	column(letter: string): string;
	required: string;
	missing(names: string): string;
	/** The columns of the file that no field takes. */
	leftOut(count: number, countText: string, names: string): string;
	/** The button that gives a column to a field. */
	assign(column: string): string;
	/** The mark of a column that the values proposed, and the note that says it. */
	guessed: string;
	guess(column: string, field: string): string;
	preview: string;
	back: string;
	cancel: string;
	close: string;
	line: string;
	problems: string;
	onlyProblems: string;
	summary(rows: number, rowsText: string, bad: number, badText: string): string;
	importRows(count: number, text: string): string;
	done(count: number, text: string): string;
	failed: string;
	wrongFile: string;
	tooLarge: string;
	empty: string;
	damaged: string;
	/** The messages of a wrong value. */
	yes: string;
	no: string;
	blank: string;
	number: string;
	integer: string;
	date: string;
	boolean: string;
	option: string;
	invalid: string;
	min(value: string): string;
	max(value: string): string;
};

export const en: GridImportMessages = {
	title: 'Import',
	drop: 'Drop an .xlsx, .csv or .tsv file here, or click to choose one',
	dropping: 'Drop the file',
	paste: 'You can also paste cells that you copied from a spreadsheet.',
	reading: 'Reading the file…',
	checking: 'Checking the rows…',
	sheet: 'Sheet',
	headerRow: 'Titles of the columns',
	row: (n) => `In row ${n}`,
	noHeader: 'No titles',
	field: 'Field',
	source: 'Column of the file',
	sample: 'Example',
	skip: 'Do not import',
	column: (letter) => `Column ${letter}`,
	required: 'required',
	missing: (names) => `Choose a column for: ${names}`,
	leftOut: (count, text, names) =>
		`${text} ${count === 1 ? 'column of the file is' : 'columns of the file are'} not imported: ${names}`,
	assign: (column) => `Assign “${column}”`,
	guessed: 'guess: check it',
	guess: (column, field) => `The column “${column}” goes to ${field}. This is a guess: check it.`,
	preview: 'Preview',
	back: 'Back',
	cancel: 'Cancel',
	close: 'Close',
	line: 'Line',
	problems: 'Problems',
	onlyProblems: 'Only rows with problems',
	summary: (rows, rowsText, bad, badText) =>
		`${rowsText} ${rows === 1 ? 'row' : 'rows'}` +
		(bad ? `, ${badText} with problems that will be left out` : ', all correct'),
	importRows: (count, text) => `Import ${text} ${count === 1 ? 'row' : 'rows'}`,
	done: (count, text) => `${text} ${count === 1 ? 'row' : 'rows'} imported`,
	failed: 'The import failed',
	wrongFile: 'This is not a file of rows. Use .xlsx, .csv or .tsv.',
	tooLarge: 'The file is too large',
	empty: 'The file has no rows',
	damaged: 'The file cannot be read',
	yes: 'Yes',
	no: 'No',
	blank: 'A value is necessary',
	number: 'Not a number',
	integer: 'Not a whole number',
	date: 'Not a date',
	boolean: 'Not yes or no',
	option: 'Not one of the choices',
	invalid: 'The value is not valid',
	min: (value) => `The minimum is ${value}`,
	max: (value) => `The maximum is ${value}`
};

export const es: GridImportMessages = {
	title: 'Importar',
	drop: 'Soltar aquí un archivo .xlsx, .csv o .tsv, o hacer clic para elegirlo',
	dropping: 'Soltar el archivo',
	paste: 'También se pueden pegar celdas copiadas de una planilla.',
	reading: 'Leyendo el archivo…',
	checking: 'Revisando las filas…',
	sheet: 'Hoja',
	headerRow: 'Títulos de las columnas',
	row: (n) => `En la fila ${n}`,
	noHeader: 'Sin títulos',
	field: 'Campo',
	source: 'Columna del archivo',
	sample: 'Ejemplo',
	skip: 'No importar',
	column: (letter) => `Columna ${letter}`,
	required: 'obligatorio',
	missing: (names) => `Falta elegir una columna para: ${names}`,
	leftOut: (count, text, names) =>
		`${text} ${count === 1 ? 'columna del archivo no se importa' : 'columnas del archivo no se importan'}: ${names}`,
	assign: (column) => `Asignar «${column}»`,
	guessed: 'propuesta, por revisar',
	guess: (column, field) => `La columna «${column}» va a ${field}. Es una propuesta por revisar.`,
	preview: 'Vista previa',
	back: 'Volver',
	cancel: 'Cancelar',
	close: 'Cerrar',
	line: 'Línea',
	problems: 'Problemas',
	onlyProblems: 'Solo filas con problemas',
	summary: (rows, rowsText, bad, badText) =>
		`${rowsText} ${rows === 1 ? 'fila' : 'filas'}` +
		(bad ? `, ${badText} con problemas que no se importan` : ', todas correctas'),
	importRows: (count, text) => `Importar ${text} ${count === 1 ? 'fila' : 'filas'}`,
	done: (count, text) => `${text} ${count === 1 ? 'fila importada' : 'filas importadas'}`,
	failed: 'No se pudo importar',
	wrongFile: 'Este no es un archivo de filas. Se aceptan .xlsx, .csv y .tsv.',
	tooLarge: 'El archivo es demasiado grande',
	empty: 'El archivo no tiene filas',
	damaged: 'No se puede leer el archivo',
	yes: 'Sí',
	no: 'No',
	blank: 'Falta un valor',
	number: 'No es un número',
	integer: 'No es un número entero',
	date: 'No es una fecha',
	boolean: 'No es sí o no',
	option: 'No es una de las opciones',
	invalid: 'El valor no es válido',
	min: (value) => `El mínimo es ${value}`,
	max: (value) => `El máximo es ${value}`
};

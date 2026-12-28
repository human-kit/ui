export type GridGroupEditMessages = {
	/** The name of the editor of a total. */
	editor: (column: string, group: string) => string;
	/** After a change. */
	spread: (column: string, group: string, rows: number) => string;
	invalid: string;
	readOnly: string;
	/** The menu item and the name of the editor of a group. */
	renameGroup: string;
	nameOfGroup: (column: string, group: string) => string;
	renamed: (name: string, rows: number) => string;
};

export const en: GridGroupEditMessages = {
	editor: (column, group) => `New total of ${column} for ${group}`,
	spread: (column, group, rows) =>
		`${column} of ${group} changed ${rows === 1 ? '1 row' : `${rows} rows`}`,
	invalid: 'Write a number.',
	readOnly: 'No row of this group can change.',
	renameGroup: 'Rename group…',
	nameOfGroup: (column, group) => `New ${column} of the group ${group}`,
	renamed: (name, rows) => `${rows === 1 ? '1 row' : `${rows} rows`} moved to ${name}`
};

export const es: GridGroupEditMessages = {
	editor: (column, group) => `Total nuevo de ${column} de ${group}`,
	spread: (column, group, rows) =>
		`Cambio en ${column} de ${group}: ${rows === 1 ? '1 fila' : `${rows} filas`}`,
	invalid: 'Hay que escribir un número.',
	readOnly: 'Ninguna fila de este grupo se puede cambiar.',
	renameGroup: 'Renombrar grupo…',
	nameOfGroup: (column, group) => `Nuevo valor de ${column} del grupo ${group}`,
	renamed: (name, rows) => `${rows === 1 ? '1 fila' : `${rows} filas`} en ${name}`
};

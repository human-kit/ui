export type GridRenameMessages = {
	/** The item of the menu of a column. */
	rename: string;
	title: (name: string) => string;
	name: string;
	/** Under the field: what an empty name does. */
	hint: (original: string) => string;
	apply: string;
	cancel: string;
	renamed: (from: string, to: string) => string;
};

export const en: GridRenameMessages = {
	rename: 'Rename…',
	title: (name) => `Rename ${name}`,
	name: 'Name',
	hint: (original) => `Empty: the original name, ${original}`,
	apply: 'Apply',
	cancel: 'Cancel',
	renamed: (from, to) => `${from} renamed to ${to}`
};

export const es: GridRenameMessages = {
	rename: 'Cambiar nombre…',
	title: (name) => `Cambiar nombre de ${name}`,
	name: 'Nombre',
	hint: (original) => `Vacío: el nombre original, ${original}`,
	apply: 'Aplicar',
	cancel: 'Cancelar',
	renamed: (from, to) => `Nombre cambiado: ${from} ahora es ${to}`
};

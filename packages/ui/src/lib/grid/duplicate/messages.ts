export type GridDuplicateMessages = {
	/** The items of the menu of a column. */
	duplicate: string;
	remove: string;
	/** The name of the copy number `n` of a column. */
	copyName: (name: string, n: number) => string;
	duplicated: (name: string) => string;
	removed: (name: string) => string;
};

export const en: GridDuplicateMessages = {
	duplicate: 'Duplicate column',
	remove: 'Remove column',
	copyName: (name, n) => (n > 1 ? `${name} (copy ${n})` : `${name} (copy)`),
	duplicated: (name) => `${name} duplicated`,
	removed: (name) => `${name} removed`
};

export const es: GridDuplicateMessages = {
	duplicate: 'Duplicar columna',
	remove: 'Quitar columna',
	copyName: (name, n) => (n > 1 ? `${name} (copia ${n})` : `${name} (copia)`),
	duplicated: (name) => `Columna ${name} duplicada`,
	removed: (name) => `Columna ${name} quitada`
};

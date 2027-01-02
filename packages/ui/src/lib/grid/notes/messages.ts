export type NoteMessages = {
	title: string;
	/** The items of the menu of a cell. */
	add: string;
	edit: string;
	save: string;
	/** Closes the panel, and the note stays as it was. */
	cancel: string;
	remove: string;
};

export const en: NoteMessages = {
	title: 'Note',
	add: 'Add note',
	edit: 'Edit note',
	save: 'Save',
	cancel: 'Cancel',
	remove: 'Remove'
};
export const es: NoteMessages = {
	title: 'Nota',
	add: 'Agregar nota',
	edit: 'Editar nota',
	save: 'Guardar',
	cancel: 'Cancelar',
	remove: 'Quitar'
};

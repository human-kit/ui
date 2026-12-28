export type RowDragMessages = {
	/** The name of the handle of a row. */
	handle(row: string): string;
	/** The header of the column of handles. */
	column: string;
	/** The text that follows the pointer for more than one row. */
	rows(count: string): string;
	picked(name: string): string;
	before(row: string): string;
	after(row: string): string;
	inside(row: string): string;
	end(list: string): string;
	zone(name: string): string;
	moved(name: string, place: string): string;
	cancelled: string;
	sorted: string;
};

export const en: RowDragMessages = {
	handle: (row) => `Move ${row}`,
	column: 'Move',
	rows: (count) => `${count} rows`,
	picked: (name) =>
		`${name} picked up. Up and Down select the place, Tab the list, Enter drops and Escape cancels.`,
	before: (row) => `Before ${row}`,
	after: (row) => `After ${row}`,
	inside: (row) => `Inside ${row}`,
	end: (list) => `At the end of ${list}`,
	zone: (name) => `On ${name}`,
	moved: (name, place) => `${name} moved. ${place}.`,
	cancelled: 'Move cancelled',
	sorted: 'Remove the sort to move rows'
};

export const es: RowDragMessages = {
	handle: (row) => `Mover ${row}`,
	column: 'Mover',
	rows: (count) => `${count} filas`,
	picked: (name) =>
		`${name} tomado. Arriba y abajo eligen el lugar, Tab la lista, Enter suelta y Escape cancela.`,
	before: (row) => `Antes de ${row}`,
	after: (row) => `Después de ${row}`,
	inside: (row) => `Dentro de ${row}`,
	end: (list) => `Al final de ${list}`,
	zone: (name) => `Sobre ${name}`,
	moved: (name, place) => `Se movió ${name}. ${place}.`,
	cancelled: 'Movimiento cancelado',
	sorted: 'Para mover filas hay que quitar el orden'
};

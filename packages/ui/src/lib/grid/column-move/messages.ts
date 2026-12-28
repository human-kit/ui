export type ColumnMoveMessages = {
	/**
	 * After a move. `position` and `total` are numbers as the locale writes them, and `side` is the pinned area
	 * of the column.
	 */
	moved(name: string, position: string, total: string, side: 'left' | 'right' | null): string;
};

export const en: ColumnMoveMessages = {
	moved: (name, position, total, side) =>
		`${name}: column ${position} of ${total}${side ? `, pinned ${side}` : ''}.`
};

export const es: ColumnMoveMessages = {
	moved: (name, position, total, side) =>
		`${name}: columna ${position} de ${total}${
			side ? `, fijada a la ${side === 'left' ? 'izquierda' : 'derecha'}` : ''
		}.`
};

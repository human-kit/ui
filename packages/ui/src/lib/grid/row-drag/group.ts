/** The grids and the drop areas that rows can go between. Each grid without a group has one of its own. */

/** A change of the rows of one grid. */
export type RowMove<T = unknown, I = T> = {
	/** `'move'`: in the grid. `'add'`: from a different grid. `'remove'`: to a different grid. */
	type: 'move' | 'add' | 'remove';
	/** The rows that move, in their order. */
	rows: T[];
	/** The row at the drop. `undefined` for the end of the list and for `'remove'`. */
	target: T | undefined;
	position: 'before' | 'after' | 'inside';
	/** The new values of fields of the rows: of the group or of the parent where they go. */
	changes: Partial<T>;
	/** The new list. `undefined` when `items` is not an array. */
	items: I[] | undefined;
};

/** A place where a drag can end. */
export type Spot = {
	list: List;
	/** The position in the view, or the number of rows for the end. */
	at: number;
	position: 'before' | 'after' | 'inside';
};

/** A grid or a drop area. */
export type List = {
	readonly element: HTMLElement;
	readonly label: string;
	/** The place under a point of the screen. */
	aim(x: number, y: number, drag: Drag): Spot | undefined;
	/** Shows the place, or removes what shows it. */
	show(spot: Spot | undefined): void;
	/** `true` when the list takes the rows there. */
	drop(spot: Spot, drag: Drag): boolean;
	/** The next place for the arrows. A drop area has one place. */
	step?(spot: Spot | undefined, by: number, drag: Drag): Spot | undefined;
	/** The place inside of the row of this place, and back. */
	enter?(spot: Spot, inside: boolean, drag: Drag): Spot;
	describe(spot: Spot, drag: Drag): string;
	/** Scrolls when a point is near a side. `true` while it scrolls. */
	scroll?(x: number, y: number): boolean;
};

export type Drag = {
	source: List;
	rows: unknown[];
	name: string;
	/** Removes the rows from their grid, after a different one took them. */
	remove(): void;
};

export type RowDragGroup<T = unknown> = {
	/**
	 * Makes an element outside the grids a place for a drop: `{@attach group.zone({ label, drop })}`.
	 * The rows do not leave their grid: the application removes them when it must.
	 */
	zone(zone: { label: string; drop(rows: T[]): void }): (element: HTMLElement) => () => void;
	/** The rows of the group have this type. */
	readonly row?: (row: T) => T;
	readonly lists: List[];
};

const inside = (element: HTMLElement, x: number, y: number) => {
	const r = element.getBoundingClientRect();
	return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
};

function make<T>(): RowDragGroup<T> {
	const lists: List[] = [];
	return {
		lists,
		zone:
			({ label, drop }) =>
			(element) => {
				const list: List = {
					element,
					label,
					aim: (x, y) => (inside(element, x, y) ? { list, at: 0, position: 'inside' } : undefined),
					show(spot) {
						element.toggleAttribute('data-row-drop-target', !!spot);
					},
					drop(_, drag) {
						drop(drag.rows as T[]);
						return true;
					},
					describe: () => label
				};
				lists.push(list);
				return () => {
					lists.splice(lists.indexOf(list), 1);
				};
			}
	};
}

/**
 * A group for rows that go between grids and drop areas. Give it to each grid with
 * `rowDraggingWith({ group })`. `items` gives the type of the rows.
 */
export function rowDragGroup<T>(_items: readonly T[] | (() => readonly T[])): RowDragGroup<T> {
	return make<T>();
}
export { make as ownGroup };

/**
 * The items that a module adds to the menu of a column. The module of menus reads them, so a module has its
 * items with `menus` on and costs nothing without it.
 */
import type { GridMenuItem } from '../menu/index.js';

/** The items for one column, by its id. An empty list adds nothing. */
export type MenuPart = (column: string) => GridMenuItem[];

const parts = new WeakMap<object, MenuPart[]>();

export function menuParts(host: object): MenuPart[] {
	let found = parts.get(host);
	if (!found) parts.set(host, (found = []));
	return found;
}

/** The same for the menu of a cell. */
export type CellPart = (cell: HTMLElement) => GridMenuItem[];

const cells = new WeakMap<object, CellPart[]>();

export function cellParts(host: object): CellPart[] {
	let found = cells.get(host);
	if (!found) cells.set(host, (found = []));
	return found;
}

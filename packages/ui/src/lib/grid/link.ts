/**
 * What a handle of `gridFor` gives to its grid, and to the parts that take it. It holds no code of the
 * handle, so a grid without one does not load it.
 */
import type { GridApi, GridPlugin } from './core.js';

export const LINK: unique symbol = Symbol('hkg.link');

export type HandleLink<T = unknown> = {
	/** The grid while it is mounted. Reactive. */
	api(): GridApi<T> | undefined;
	/** The items now. Reactive. */
	items(): unknown;
	/** The new list after the user moved rows. It stays until the items of the application change. */
	setItems(next: unknown[]): void;
	readonly modules: Readonly<Record<string, unknown>>;
	/** The columns of the handle, if it has them. Reactive. */
	columns(): readonly unknown[] | undefined;
	/** Takes the handle for one grid. It throws when a different grid has it. The result gives it back. */
	claim(): () => void;
	attach(api: GridApi<T>): void;
	/** Starts a grid that waits for the view to come near it. The grid sets it, and takes it away at the start. */
	begin?: () => void;
	/** The module that tells the handle what changed. */
	readonly watch: GridPlugin<T, object>;
};

/** The grid of a handle, or `undefined` while it is not mounted. Reactive. For the parts of the library. */
export const apiOf = <T>(grid: object): GridApi<T> | undefined =>
	(grid as { [LINK]: HandleLink<T> })[LINK].api();

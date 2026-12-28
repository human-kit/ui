import type { Snippet } from 'svelte';
import type { HTMLAttributes } from 'svelte/elements';
import type { SideBarState } from '../data/state.js';
import type { GridSideBarMessages } from './messages.js';

export type { SideBarState };

/**
 * The panels of the library that a grid with these members has. `'columns'` needs `menus`, `'filters'`
 * needs `filtering`, `'groups'` needs `grouping`, `'pivot'` needs `pivoting` and `'chart'` needs `charting`.
 */
export type SideTool<G> =
	| ('menus' extends keyof G ? 'columns' : never)
	| ('filtering' extends keyof G ? 'filters' : never)
	| ('expansion' extends keyof G ? 'groups' : never)
	| ('pivot' extends keyof G ? 'pivot' : never)
	| ('chart' extends keyof G ? 'chart' : never);

/** A panel of the application. */
export type SidePanel<I extends string = string> = {
	id: I;
	label: string;
	content: Snippet;
	/** The picture of its tab. */
	icon?: Snippet;
};

export type GridSideBarProps<G, I extends string = never> = Omit<
	HTMLAttributes<HTMLDivElement>,
	'onchange' | 'children'
> & {
	/** The handle of the grid, from `gridFor`. */
	grid: G;
	/** The open panel and its width. Bindable, and it can go in the saved state of the grid. */
	value?: SideBarState;
	/** The panel that is open at the start, without `value`. */
	defaultOpen?: NoInfer<SideTool<G> | I> | null;
	onChange?: (value: SideBarState) => void;
	/** The panels of the library that show, in this order. By default, all that the grid has. */
	tools?: readonly NoInfer<SideTool<G>>[];
	/** The panels of the application. */
	panels?: readonly SidePanel<I>[];
	/** The side of the grid. A right-to-left page mirrors it, the same as a pinned column. */
	side?: 'left' | 'right';
	messages?: Partial<GridSideBarMessages>;
	/** The grid. The side bar then puts itself at a side of it. */
	children?: Snippet;
};

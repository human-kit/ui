import type { Snippet } from 'svelte';

/** The modules that each group of actions needs: one of them in the handle. */
type Needs = {
	history: 'editing';
	find: 'finding';
	quickFilter: 'filtering';
	clearFilters: 'filtering';
	groups: 'grouping' | 'tree';
	columns: 'menus';
	calculated: 'calculating';
	export: 'exporting';
	print: 'printing';
	chart: 'charting';
};

/** The name of a group of actions that a handle with the modules `M` has. */
export type GridToolbarAction<M> = {
	[K in keyof Needs]: [Extract<keyof M, Needs[K]>] extends [never] ? never : K;
}[keyof Needs];

/** A group of actions of the library, or a part of the application. */
export type GridToolbarItem<M> = GridToolbarAction<M> | Snippet;

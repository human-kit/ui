/**
 * Formulas in the cells of a grid. `createFormulas` makes the sheet of the formulas, and the `formulas`
 * prop of the grid shows them and lets the user write them.
 */
import type { ComputedColumn, WithComputed } from '../data/computed.js';
import {
	createFormulaSheet,
	type FormulaChange,
	type FormulaSheet,
	type FormulaSheetOptions
} from '../data/formula.js';
import type { Field, Key } from '../data/types.js';
import type { ToolKit } from '../agent.js';
import type { GridPlugin } from '../core.js';
import { formulaPlugin, type Link } from './grid.js';
import type { GridFormulaMessages } from './messages.js';
import type { FormulaDownloadOptions } from './xlsx.js';

export { default as FormulaBar } from './formula-bar.svelte';
export { en as formulaEn, es as formulaEs, type GridFormulaMessages } from './messages.js';
export {
	formulaError,
	formulaFunction,
	FormulaError,
	isFormulaError,
	type FormulaChange,
	type FormulaValue
} from '../data/formula.js';
export type { FormulaDownloadOptions } from './xlsx.js';

/** A change of a formula by the user, to keep it. Without `key`, the formula is of the whole column. */
export type CellFormulaText<K = Key, N extends string = string> = {
	key?: K;
	field: N;
	formula: string | null;
};

/** The cell that the formula bar shows. */
export type FormulaCell = {
	key: Key;
	column: string;
	field: string;
	/** The title of the column and the name of the row. */
	name: string;
	kind: 'cell' | 'column' | undefined;
	/** The formula, or the value as a text. */
	text: string;
	editable: boolean;
	/** Why the cell shows an error. */
	error: string | undefined;
};

/** What `FormulaBar` uses. */
export type FormulaBarLink = {
	words(): GridFormulaMessages;
	props(initial: string, label: string): Record<string, unknown>;
	attach(input: unknown): void;
	whole(next: boolean): void;
	readonly isWhole: boolean | undefined;
	accept(): void;
	cancel(): void;
};

/** `grid.formulas`. `I` is the id of a column. */
export type GridFormulaApi<T, I extends string = string> = {
	/** The sheet: values, checks and the functions. */
	readonly sheet: FormulaSheet<T, T, Key, string>;
	/** The formula of a cell. */
	get(key: Key, column: I): string | undefined;
	/** As an edit of the user: it has a step of undo, and `onFormulaChange` runs. */
	set(key: Key, column: I, formula: string | null): FormulaChange;
	/** One formula for all the cells of a column, with a step of undo. */
	setColumn(column: I, formula: string | null): FormulaChange;
	/** Opens the editor of a cell. */
	edit(key: Key, column: I): boolean;
	/** The focused cell. Reactive. */
	readonly active: FormulaCell | undefined;
	/** `true` while an editor of formulas is open. Reactive. */
	readonly editing: boolean;
	/** An Excel file of the rows and columns that the grid shows, with the formulas. */
	download(options?: FormulaDownloadOptions): Promise<Blob>;
	tools?(kit: ToolKit): void;
	/** For `FormulaBar`. */
	bar: FormulaBarLink;
};

/** What the `formulas` prop of a grid takes: the sheet, with its part for the grid. */
export type GridFormulas<R, V, K, N extends string> = FormulaSheet<R, V, K, N> & {
	readonly module: GridPlugin<never, { formulas: GridFormulaApi<never> }>;
	/** The rows of the sheet: the grid must show the same ones. */
	readonly items: () => readonly R[];
};

type GridOptions<K, N extends string> = {
	/** The user changed formulas: in the editor, the bar, with a paste or a fill, or with undo. */
	onFormulaChange?: (changes: CellFormulaText<NoInfer<K>, NoInfer<N>>[]) => void;
	formulaMessages?: Partial<GridFormulaMessages>;
};

type IdOf<R> = R extends { id: infer I extends Key } ? I : Key;
type Names<V, F> = Field<V> | (keyof F & string);

/**
 * Makes the formulas of a grid. The options are the ones of `createFormulaSheet`, and the changes of
 * the user. One source of formulas belongs to one grid.
 */
export function createFormulas<
	R extends { id: Key },
	const F extends Record<string, string> = Record<never, never>,
	K extends Key = IdOf<R>,
	const C extends readonly ComputedColumn<NoInfer<R>>[] = readonly []
>(
	items: readonly R[],
	options?: FormulaSheetOptions<
		NoInfer<R>,
		WithComputed<NoInfer<R>, NoInfer<C>>,
		F,
		K,
		Names<WithComputed<NoInfer<R>, NoInfer<C>>, F>,
		C
	> &
		GridOptions<K, Names<WithComputed<NoInfer<R>, NoInfer<C>>, F>>
): GridFormulas<R, WithComputed<R, C>, K, Names<WithComputed<R, C>, F>>;
export function createFormulas<
	R,
	K extends Key,
	const F extends Record<string, string> = Record<never, never>,
	const C extends readonly ComputedColumn<NoInfer<R>>[] = readonly []
>(
	items: readonly R[],
	options: FormulaSheetOptions<
		NoInfer<R>,
		WithComputed<NoInfer<R>, NoInfer<C>>,
		F,
		K,
		Names<WithComputed<NoInfer<R>, NoInfer<C>>, F>,
		C
	> &
		GridOptions<K, Names<WithComputed<NoInfer<R>, NoInfer<C>>, F>> & {
			getKey: (row: NoInfer<R>) => K;
		}
): GridFormulas<R, WithComputed<R, C>, K, Names<WithComputed<R, C>, F>>;
export function createFormulas(items: readonly unknown[], options: object = {}): unknown {
	const { onFormulaChange, formulaMessages } = options as GridOptions<Key, string>;
	const sheet = createFormulaSheet(
		items as { id: Key }[],
		options as never
	) as unknown as FormulaSheet<unknown, unknown, Key, string>;
	const link: Link = {
		sheet: sheet as never,
		onChange: onFormulaChange as Link['onChange'],
		messages: formulaMessages,
		listeners: new Set()
	};
	let current = items;
	/** A change of the application: the grid shows it. */
	const shown =
		<A extends unknown[], T>(run: (...args: A) => T) =>
		(...args: A) => {
			const result = run(...args);
			for (const repaint of link.listeners) repaint();
			return result;
		};
	return {
		...sheet,
		setFormula: shown(sheet.setFormula),
		setFormulas: shown(sheet.setFormulas),
		setColumnFormula: shown(sheet.setColumnFormula),
		apply: shown((change: Parameters<typeof sheet.apply>[0]) => {
			current = change.items as unknown[];
			return sheet.apply(change);
		}),
		setItems: shown(sheet.setItems),
		recalculate: shown(sheet.recalculate),
		module: formulaPlugin(link),
		items: () => current
	};
}

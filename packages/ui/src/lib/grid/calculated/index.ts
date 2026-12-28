/**
 * Calculated columns that the user makes: `<Grid {calculating}>`. A column has a name and an expression over
 * the other columns, such as `[price] * [units]`. Sorting, filtering, groups, totals, export, the saved state
 * and the tools of an agent work on it. A grid without this module does not load this file.
 */
import type { Key } from '../source.js';
import type { ColumnDef, GridOptions, PluginHooks, PluginHost } from '../core.js';
import { arrangementOf } from '../columns/arrange.js';
import { forgetColumn } from '../columns/forget.js';
import { menuParts } from '../columns/menu-parts.js';
import { createPanel } from '../columns/panel.svelte.js';
import {
	expressionInFile,
	compileExpression,
	FormulaError,
	FormulaSyntaxError,
	renameReferences,
	type Expression
} from '../data/expression.js';
import { formulaError } from '../data/formula-functions.js';
import { gridStyles } from '../style-sheets.js';
import type { CalculatedColumn, CalculatedId } from '../user-columns.js';
import { formatCalculated } from './format.js';
import { en, es, type GridCalculatedMessages } from './messages.js';

export type { GridCalculatedMessages } from './messages.js';
export { FormulaSyntaxError };

/** The calculated columns. It is `grid.calculated`. */
/** What the module of formulas adds to the grid. */
type Formulas = {
	formulas?: {
		sheet: {
			kind(key: Key, field: string): string | undefined;
			value(key: Key, field: string): unknown;
		};
	};
};

export type GridCalculatedApi<I extends string = string> = {
	readonly list: CalculatedColumn<I>[];
	/** It throws `FormulaSyntaxError` for an expression that is not correct. */
	add<const X extends string>(column: NewCalculatedColumn<I, X>): CalculatedId;
	/** `false` for a column that does not exist or is `readOnly`. */
	update<const X extends string>(
		id: CalculatedId,
		changes: Partial<NewCalculatedColumn<I, X>>
	): boolean;
	remove(id: CalculatedId): boolean;
	/** Opens the dialog: of a new column that goes after `after`, or of the column `id`. */
	open(id?: CalculatedId, after?: I): void;
};

type Referenced<S> = S extends `${string}[${infer Name}]${infer Rest}`
	? Name | Referenced<Rest>
	: never;
type WithoutTexts<S> = S extends `${infer A}"${string}"${infer B}` ? `${A} ${WithoutTexts<B>}` : S;
/** A literal expression with a column that does not exist is a type error. */
export type CheckedExpression<X extends string, I extends string> = string extends X
	? X
	: [Exclude<Referenced<WithoutTexts<X>>, I>] extends [never]
		? X
		: { unknownColumn: Exclude<Referenced<WithoutTexts<X>>, I> };

export type NewCalculatedColumn<I extends string, X extends string> = Omit<
	CalculatedColumn<I>,
	'id' | 'expression'
> & { id?: CalculatedId; expression: X & CheckedExpression<X, I> };

/**
 * Calculated columns that come from code, with the ids in their expressions as types. It returns the same
 * array. `columns` are the columns of the grid.
 *
 * ```ts
 * calculatedColumnsFor(columns, [{ id: 'calc:margin', header: 'Margin', expression: '[price] - [cost]' }])
 * ```
 */
export function calculatedColumnsFor<
	const C extends readonly { id?: string; accessorKey?: string }[],
	const L extends readonly { id: CalculatedId; expression: string }[]
>(
	_columns: C,
	list: L & {
		[K in keyof L]: CalculatedColumn<NoInfer<ColumnIdOf<C[number]>>> & {
			expression: CheckedExpression<L[K]['expression'], ColumnIdOf<C[number]> | L[number]['id']>;
		};
	}
): CalculatedColumn<ColumnIdOf<C[number]> | L[number]['id']>[] {
	return list as never;
}
type ColumnIdOf<E> = E extends { id: infer I extends string }
	? I
	: E extends { accessorKey: infer K extends string }
		? K
		: never;

type Options = {
	calculatedColumns?: readonly CalculatedColumn[];
	defaultCalculatedColumns?: readonly CalculatedColumn[];
	onCalculatedColumnsChange?: (columns: CalculatedColumn[]) => void;
	calculatedMessages?: Partial<GridCalculatedMessages>;
};

/** What the dialog edits. */
export type CalculatedDraft = {
	name: string;
	/** With the names of the columns, not their ids. */
	expression: string;
	format: NonNullable<CalculatedColumn['format']>;
	decimals: number | undefined;
	currency: string;
	total: NonNullable<CalculatedColumn['aggregate']> | 'none';
};
export type CalculatedTarget = {
	anchor: HTMLElement;
	id: CalculatedId | undefined;
	draft: CalculatedDraft;
	/** The columns that the expression can read. */
	columns: { id: string; name: string }[];
	/** `true` when the grid has groups. */
	totals: boolean;
};
export type CalculatedKit = {
	words(): GridCalculatedMessages;
	locale(): string | undefined;
	rtl(): boolean;
	/** The problem of a draft, or the value of its first row. */
	check(target: CalculatedTarget, draft: CalculatedDraft): { error?: string; preview?: string };
	save(target: CalculatedTarget, draft: CalculatedDraft): void;
};

type Entry = {
	column: CalculatedColumn;
	expression?: Expression;
	/** Set when the expression cannot run. */
	broken?: FormulaError;
	/** The last value in one evaluation, so that a column that many others read runs one time. */
	seen: number;
	value: unknown;
};

const RULES = [
	':where([data-grid-calculated])>span:first-of-type::before{content:"ƒ " / "";font-style:italic;opacity:.6}'
];
const adoptStyles = gridStyles(...RULES);

function createCalculating<T>(host: PluginHost<T>) {
	const o = () => host.options() as GridOptions<T> & Options;
	const arrangement = arrangementOf(host);
	const read = (list: readonly CalculatedColumn[] | undefined): CalculatedColumn[] =>
		(list ?? []).map((c) => ({ ...c }));
	let list = read(o().calculatedColumns ?? o().defaultCalculatedColumns);
	const used = new Set<string>(list.map((c) => c.id));
	/** The columns of the application and the ones that other modules made, without the calculated ones. */
	let others: ColumnDef<T>[] = [];
	let run = 0;
	let depth = 0;

	const words = (): GridCalculatedMessages => ({
		...(o().locale?.toLowerCase().startsWith('es') ? es : en),
		...o().calculatedMessages
	});
	const columns = () => host.columns() as ColumnDef<T>[];
	const column = (id: string) => columns().find((c) => c.id === id);
	const nameOf = (c: ColumnDef<T>) => c.textValue ?? c.header ?? c.id;
	const redefine = () => host.grid.update({ columns: [...host.options().columns] });
	const server = () => !!(o().data as { fetchAll?: unknown }).fetchAll;
	const changed = () => o().onCalculatedColumnsChange?.(read(list));

	// ───── the values ─────
	let grid: Formulas | undefined;
	/** The sheet of the module of formulas, when the grid has it. */
	function formulaCells() {
		if (!grid)
			try {
				grid = host.grid as unknown as Formulas;
			} catch {
				// The grid does not exist while it defines its first columns.
			}
		return grid?.formulas?.sheet;
	}
	/** The functions that read the value of each column of one list. */
	function readers(defs: readonly CalculatedColumn[]) {
		const entries = new Map<string, Entry>(
			defs.map((column) => [column.id, { column, seen: 0, value: undefined }])
		);
		const plain = new Map(others.map((c) => [c.id, c]));
		const known = (name: string) => entries.has(name) || plain.has(name);
		for (const entry of entries.values()) {
			try {
				entry.expression = compileExpression(entry.column.expression, known);
			} catch {
				// A column that went away, or a saved text that nobody checked.
				entry.broken = formulaError('#NAME?');
			}
		}
		// A column that reads itself, also through others, has no value.
		const state = new Map<Entry, 1 | 2>();
		const circular = (entry: Entry): boolean => {
			const known = state.get(entry);
			if (known === 2) return false;
			if (known === 1) return true;
			state.set(entry, 1);
			let loop = false;
			for (const name of entry.expression?.references ?? []) {
				const next = entries.get(name);
				if (next && circular(next)) loop = true;
			}
			state.set(entry, 2);
			if (loop) entry.broken = formulaError('#CIRC!');
			return loop;
		};
		for (const entry of entries.values()) circular(entry);

		const value = (name: string, row: T): unknown => {
			const entry = entries.get(name);
			if (entry) return calculate(entry, row);
			const c = plain.get(name)!;
			const field = c.accessorKey ?? c.id;
			// A cell with a formula has its value in the sheet of formulas, and not in the row.
			const sheet = formulaCells();
			if (sheet) {
				const { getKey } = o() as { getKey?: (row: T) => Key };
				const key = getKey ? getKey(row) : (row as { id: Key }).id;
				if (sheet.kind(key, field)) return sheet.value(key, field);
			}
			return c.accessor ? c.accessor(row) : (row as Record<string, unknown>)[field];
		};
		function calculate(entry: Entry, row: T): unknown {
			if (entry.broken) return entry.broken;
			if (depth && entry.seen === run) return entry.value;
			if (!depth) run++;
			depth++;
			const result = entry.expression!.run((name) => value(name, row));
			depth--;
			entry.seen = run;
			return (entry.value = result);
		}
		/** `agent: false` when the column reads one that an agent cannot see. */
		const hidden = (name: string, seen = new Set<string>()): boolean => {
			const entry = entries.get(name);
			if (!entry) return plain.get(name)?.agent === false;
			if (seen.has(name)) return false;
			seen.add(name);
			return !!entry.expression?.references.some((r) => hidden(r, seen));
		};
		return { entries, calculate, hidden };
	}

	function define(given: ColumnDef<T>[]): ColumnDef<T>[] {
		others = given;
		if (!list.length) return given;
		const made = readers(list);
		const out = [...given];
		const data = o().data as unknown as readonly T[] | { row(i: number): T | undefined };
		const first = Array.isArray(data)
			? data[0]
			: (data as { row(i: number): T | undefined }).row(0);
		for (const def of list) {
			const entry = made.entries.get(def.id)!;
			const accessor = (row: T) => made.calculate(entry, row);
			const numeric =
				def.format && def.format !== 'auto'
					? def.format !== 'text'
					: first !== undefined && typeof accessor(first) === 'number';
			const col = {
				id: def.id,
				header: def.header,
				textValue: def.header,
				accessor,
				sortValue: (row: T) => {
					const v = accessor(row);
					return v instanceof FormulaError ? null : v;
				},
				sortable: !server(),
				filter: server() ? false : numeric ? { type: 'number' } : true,
				...(numeric && { align: 'right' as const }),
				...(def.aggregate && { aggregate: def.aggregate }),
				format: (value: unknown) =>
					formatCalculated(value, def, o().locale, o().messages ?? yesNo()),
				calculated: true,
				...(made.hidden(def.id) && { agent: false as const })
			} as unknown as ColumnDef<T>;
			const at = def.after === undefined ? -1 : out.findIndex((c) => c.id === def.after);
			if (at < 0) out.push(col);
			else {
				const anchor = out[at];
				arrangement.beside.set(def.id, anchor.id);
				out.splice(at + 1, 0, anchor.pin ? { ...col, pin: anchor.pin } : col);
			}
		}
		return out;
	}
	const yesNo = () =>
		o().locale?.toLowerCase().startsWith('es') ? { yes: 'Sí', no: 'No' } : { yes: 'Yes', no: 'No' };

	// ───── changes ─────
	/** The problem of an expression with ids, as a text, or `undefined`. */
	function problem(expression: string, id: CalculatedId | undefined): string | undefined {
		const w = words();
		const ids = new Set(others.map((c) => c.id));
		for (const c of list) ids.add(c.id);
		try {
			const made = compileExpression(expression, (name) => ids.has(name));
			// A loop goes through the references of the columns back to this one.
			const seen = new Set<string>();
			const reaches = (name: string): boolean => {
				if (name === id) return true;
				if (seen.has(name)) return false;
				seen.add(name);
				const other = list.find((c) => c.id === name);
				if (!other) return false;
				try {
					return compileExpression(other.expression, (n) => ids.has(n)).references.some(reaches);
				} catch {
					return false;
				}
			};
			if (id && made.references.some(reaches)) return w.circular;
		} catch (error) {
			if (error instanceof FormulaSyntaxError) return w.syntax(error.message, error.position + 1);
			throw error;
		}
	}
	function freeId(): CalculatedId {
		let n = 1;
		while (used.has(`calc:${n}`)) n++;
		return `calc:${n}`;
	}
	function add(given: CalculatedColumn | Omit<CalculatedColumn, 'id'>): CalculatedId {
		const wrong = problem(given.expression, undefined);
		if (wrong) throw new FormulaSyntaxError(wrong, 0);
		const id = ('id' in given && given.id) || freeId();
		used.add(id);
		list = [...list.filter((c) => c.id !== id), { ...given, id }];
		redefine();
		changed();
		host.say(words().added(given.header));
		return id;
	}
	function update(id: CalculatedId, changes: Partial<CalculatedColumn>): boolean {
		const before = list.find((c) => c.id === id);
		if (!before || before.readOnly) return false;
		const next = { ...before, ...changes, id };
		const wrong = problem(next.expression, id);
		if (wrong) throw new FormulaSyntaxError(wrong, 0);
		list = list.map((c) => (c === before ? next : c));
		redefine();
		changed();
		host.say(words().saved(next.header));
		return true;
	}
	function remove(id: CalculatedId): boolean {
		const before = list.find((c) => c.id === id);
		if (!before || before.readOnly) return false;
		forgetColumn(host.grid as never, id);
		// The copies of the column go with it.
		for (const copy of host.grid.copies?.list ?? [])
			if (copy.of === id) host.grid.copies!.remove(copy.id as never);
		list = list.filter((c) => c !== before);
		arrangement.beside.delete(id);
		redefine();
		changed();
		host.say(words().removed(before.header));
		return true;
	}

	// ───── the dialog ─────
	/** The expression with the names that the user sees. A name that two columns have stays as its id. */
	function named(expression: string, choices: { id: string; name: string }[]) {
		return renameReferences(expression, (ref) => {
			const found = choices.find((c) => c.id === ref);
			return found && readable(found.name, choices) ? found.name : undefined;
		});
	}
	const readable = (name: string, choices: { name: string }[]) =>
		!/[\]#]/.test(name) &&
		choices.filter((c) => c.name.toLowerCase() === name.toLowerCase()).length === 1;
	/** The expression with ids, from the one of the dialog. */
	function identified(expression: string, choices: { id: string; name: string }[]) {
		return renameReferences(expression, (ref) => {
			const lower = ref.toLowerCase();
			return (
				choices.find((c) => c.name === ref)?.id ??
				choices.find((c) => c.name.toLowerCase() === lower)?.id
			);
		});
	}
	const choicesFor = (id: CalculatedId | undefined) =>
		columns()
			.filter(
				(c) =>
					c.kind !== 'selection' &&
					c.id !== id &&
					(c.accessor || c.accessorKey || c.format || hasField(c.id))
			)
			.map((c) => ({ id: c.id, name: nameOf(c) }));
	function hasField(id: string) {
		const data = o().data as unknown as readonly unknown[] | { row(i: number): unknown };
		const first = Array.isArray(data) ? data[0] : (data as { row(i: number): unknown }).row(0);
		return !!first && typeof first === 'object' && id in first;
	}

	function check(target: CalculatedTarget, draft: CalculatedDraft) {
		const w = words();
		if (!draft.expression.trim()) return { error: w.expressionRequired };
		const expression = identified(draft.expression, target.columns);
		const error = problem(expression, target.id);
		if (error) return { error };
		const data = o().data as unknown as readonly T[] | { row(i: number): T | undefined };
		const first = Array.isArray(data)
			? data[0]
			: (data as { row(i: number): T | undefined }).row(0);
		if (first === undefined) return {};
		const probe: CalculatedColumn = { id: 'calc:\u0000', header: '', expression };
		const made = readers([...list.filter((c) => c.id !== target.id), probe]);
		return {
			preview: formatCalculated(
				made.calculate(made.entries.get(probe.id)!, first),
				{ format: draft.format, decimals: draft.decimals, currency: draft.currency },
				o().locale,
				yesNo()
			)
		};
	}
	function save(target: CalculatedTarget, draft: CalculatedDraft) {
		const values = {
			header: draft.name.trim(),
			expression: identified(draft.expression, target.columns),
			format: draft.format,
			decimals: draft.decimals,
			currency: draft.format === 'currency' ? draft.currency.trim().toUpperCase() : undefined,
			aggregate: draft.total === 'none' ? undefined : draft.total
		};
		if (target.id) update(target.id, values);
		else {
			const after = pending;
			const id = add({ ...values, ...(after && { after }) });
			requestAnimationFrame(() => host.grid.focus(-1, id as never));
		}
	}
	const panel = createPanel<T, CalculatedTarget, CalculatedKit>(
		host,
		() => import('./dialog.svelte'),
		() => ({
			words,
			locale: () => o().locale,
			rtl: () => host.geometry.rtl,
			check,
			save
		})
	);
	/** The column that a new column goes after. */
	let pending: string | undefined;
	function open(id?: CalculatedId, after?: string) {
		const found = id ? list.find((c) => c.id === id) : undefined;
		if (id && (!found || found.readOnly)) return;
		pending = after;
		const choices = choicesFor(id);
		const anchor =
			host.root.querySelector<HTMLElement>(
				`[data-grid-header] [data-column="${CSS.escape(id ?? after ?? '')}"]`
			) ?? host.root;
		void panel.show({
			anchor,
			id,
			columns: choices,
			totals: !!(o().grouping || o().tree),
			draft: {
				name: found?.header ?? '',
				expression: found ? named(found.expression, choices) : '',
				format: found?.format ?? 'auto',
				decimals: found?.decimals,
				currency: found?.currency ?? 'USD',
				total: found?.aggregate ?? 'none'
			}
		});
	}

	const api: GridCalculatedApi = {
		// For the export: the expression of a column as the formula of one cell of the file.
		...{
			formula(id: string, ref: (column: string) => string | undefined) {
				const found = list.find((c) => c.id === id);
				return found && expressionInFile(found.expression, ref);
			}
		},
		get list() {
			return read(list);
		},
		add: (column) => add(column as never),
		update: (id, changes) => update(id, changes as never),
		remove,
		open
	};

	menuParts(host).push((id) => {
		const c = column(id);
		if (!c || c.kind === 'selection') return [];
		const own = list.find((x) => x.id === id);
		const w = words();
		return [
			{ id: 'calculated-add', label: w.add, onAction: () => open(undefined, id) },
			...(own && !own.readOnly
				? [
						{ id: 'calculated-edit', label: w.edit, onAction: () => open(own.id) },
						{
							id: 'calculated-remove',
							label: w.remove,
							onAction: () => {
								const after = own.after;
								remove(own.id);
								if (after) host.grid.focus(-1, after as never);
							}
						}
					]
				: [])
		];
	});

	const hooks: PluginHooks<T, { calculated: GridCalculatedApi }> = {
		define,
		head(cell, c) {
			const on = !!(c as { calculated?: boolean }).calculated;
			if (on === cell.hasAttribute('data-grid-calculated')) return;
			cell.toggleAttribute('data-grid-calculated', on);
			if (on) cell.setAttribute('aria-description', words().calculated);
			else cell.removeAttribute('aria-description');
		},
		chrome() {
			adoptStyles(host.root);
		},
		update(next) {
			const given = next as Options;
			if ('calculatedColumns' in given) {
				list = read(given.calculatedColumns);
				for (const c of list) used.add(c.id);
				queueMicrotask(redefine);
			}
			// The values can be different with new columns, so the grid sorts and filters again.
			return 'columns' in (next as object) && list.length ? 'view' : undefined;
		},
		api: { calculated: api },
		destroy() {
			panel.destroy();
		}
	};
	return hooks;
}

/** The module of calculated columns for `<Grid {calculating}>`. */
export const calculating = <T>(
	host: PluginHost<T>
): PluginHooks<T, { calculated: GridCalculatedApi }> => createCalculating(host);

/**
 * Formulas in cells. A sheet keeps them beside the items, which it never changes. A reference has the
 * key of its row and the name of its field. Thus it stays correct after a sort, an insert and a remove.
 * A change calculates only the cells that depend on it.
 */
import { getter, type Computed, type ComputedColumn, type WithComputed } from './computed.js';
import {
	builtins,
	compare,
	dateOfSerial,
	formulaError,
	FormulaError,
	serialOf,
	single,
	Span,
	textResult,
	toNumber,
	toText,
	type Argument,
	type Environment,
	type FormulaFunction,
	type FormulaValue
} from './formula-functions.js';
import {
	columnLetters,
	fieldText,
	FormulaSyntaxError,
	parse,
	print,
	type BinaryOperator,
	type Node,
	type ParseContext,
	type RangeNodeOfTree,
	type ReferenceNode,
	type RowReference,
	type Writer
} from './formula-parse.js';
import type { Field, Key, RowChange, Value } from './types.js';
import { read, scalarFields } from './values.js';
import type { CellValue, XlsxColumn } from './xlsx.js';

export {
	formulaError,
	formulaFunction,
	FormulaError,
	isFormulaError,
	type ArgumentKind,
	type FormulaErrorCode,
	type FormulaFunction,
	type FormulaValue
} from './formula-functions.js';

type IdOf<R> = R extends { id: infer I extends Key } ? I : Key;

// A text in quotes can have brackets, which are not references.
type WithoutTexts<S> = S extends `${infer A}"${string}"${infer B}` ? `${A} ${WithoutTexts<B>}` : S;
type Referenced<S> = S extends `${string}[${infer Body}]${infer Rest}`
	? (Body extends `${infer Name}#${string}` ? Name : Body) | Referenced<Rest>
	: never;
type UnknownIn<S, N> = Exclude<Referenced<WithoutTexts<S>>, N>;
/** A literal formula that names a field which does not exist is a type error. */
export type CheckFormulas<F, N> = {
	[X in keyof F]: F[X] extends string
		? string extends F[X]
			? F[X]
			: [UnknownIn<F[X], N>] extends [never]
				? F[X]
				: // An object, not a text: two texts make `never`, and the error then hides the name.
					{ unknownField: UnknownIn<F[X], N> }
		: F[X];
};

/** The value of one cell: the value of the item, or the result of a formula. */
export type CellResult<V, X> = (X extends Field<V> ? Value<V, X> : never) | FormulaValue;

export type FormulaChange =
	| {
			ok: true;
			/** The number of formula cells that the change calculated. */
			recalculated: number;
	  }
	| {
			ok: false;
			message: string;
			/** The position in the text of the formula. */
			position: number;
			/** The number of the formula in the list of `setFormulas`. */
			index: number;
	  };

export type CellFormula<K, N> = { key: K; field: N; formula: string | null };

export type FormulaSheet<R, V, K, N extends string> = {
	/** The fields in the order of the letters `A`, `B`, `C`. */
	readonly columns: readonly N[];
	/** `undefined` when no row has the key. */
	value<X extends N>(key: K, field: X): CellResult<V, X> | undefined;
	/** The same, for the row at a position of the items. */
	valueAt<X extends N>(index: number, field: X): CellResult<V, X> | undefined;
	/** The formula of a cell with `[field]` references. */
	formula(key: K, field: N): string | undefined;
	/** The formula of a column, after the changes that a removal of rows made to it. */
	columnFormula(field: N): string | undefined;
	/**
	 * The formula with references such as `B2`, for the order of `view`. `undefined` without a formula,
	 * and when that order cannot show a range as cells.
	 */
	a1(key: K, field: N, view?: readonly K[]): string | undefined;
	/**
	 * Gives a cell its formula, or removes it with `null`. `B2` references go by the order of `view`.
	 * The default is the order of the items.
	 */
	setFormula(key: K, field: N, formula: string | null, view?: readonly K[]): FormulaChange;
	/** Many cells with one calculation. It changes nothing when one formula is not valid. */
	setFormulas(list: readonly CellFormula<K, N>[], view?: readonly K[]): FormulaChange;
	/** One formula for each row of a field. A formula of a cell has priority. */
	setColumnFormula(field: N, formula: string | null): FormulaChange;
	/** Takes a change from `applyChanges`, and gives the number of calculated cells. */
	apply(change: RowChange<R>): number;
	/**
	 * Takes the new list of the items, and finds the changes by the keys. It gives the number of calculated
	 * cells. Use `apply` when you have the change: it does not compare the lists.
	 */
	setItems(items: readonly R[]): number;
	/**
	 * The formula of a cell, as a copy on a different cell gives it. A row with a key moves as many lines of
	 * `view` as the cell moves, and a fixed row, `[price#$3]`, stays. The default of `view` is the items.
	 */
	copy(
		from: { key: K; field: N },
		to: { key: K; field: N },
		view?: readonly K[]
	): string | undefined;
	/** `'cell'` for the formula of one cell, `'column'` for the formula of the column. */
	kind(key: K, field: N): 'cell' | 'column' | undefined;
	/** Why a text is not a formula of a cell, without a change. `undefined` for a correct one. */
	check(
		key: K,
		formula: string,
		view?: readonly K[]
	): Extract<FormulaChange, { ok: false }> | undefined;
	/** The functions: the built-in ones and the ones of the application. */
	readonly functions: ReadonlyMap<string, FormulaFunction>;
	/** Calculates all formulas again, with a new `TODAY` and `NOW`. */
	recalculate(): number;
	/** The value of a field of a row, for `defineComputed`. */
	accessor<X extends N>(field: X): (row: R) => CellResult<V, X>;
	/** The same for numbers. Each other value is `null`. */
	numberAccessor(field: N): (row: R) => number | null;
	/**
	 * Columns for `xlsxSheet`, with formulas that have the references of the file. Give the same
	 * `indexes` as to the sheet. A formula that the file cannot hold gives its value.
	 */
	xlsxColumns(
		fields?: readonly N[],
		options?: {
			indexes?: Uint32Array;
			/** The number of lines before the first row. The default is 1, for the headers. */
			headerLines?: number;
		}
	): XlsxColumn<R>[];
};

export type FormulaSheetOptions<R, V, F, K, N, C> = {
	/** The key of a row. The default is the field `id`. */
	getKey?: (row: R) => K;
	/** The fields in the order of the letters. The default is the order of the items. */
	columns?: readonly NoInfer<N>[];
	/** One formula for each row of a field, for example `{ total: '[price]*[qty]' }`. */
	formulas?: F & CheckFormulas<F, NoInfer<Field<V> | keyof F>>;
	/** Functions of the application. Make them with `formulaFunction`. */
	functions?: Readonly<Record<string, FormulaFunction>>;
	computed?: C;
	/** The time zone of the calendar of a `Date`. The default is `'local'`. */
	timeZone?: 'local' | 'utc';
	now?: () => Date;
	/** A range with more cells gives `#VALUE!`. The default is 10 million. */
	maxRangeCells?: number;
};

type Names<V, F> = Field<V> | (keyof F & string);

export function createFormulaSheet<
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
	>
): FormulaSheet<R, WithComputed<R, C>, K, Names<WithComputed<R, C>, F>>;
export function createFormulaSheet<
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
	> & { getKey: (row: NoInfer<R>) => K }
): FormulaSheet<R, WithComputed<R, C>, K, Names<WithComputed<R, C>, F>>;
export function createFormulaSheet(items: readonly unknown[], options: object = {}): unknown {
	return buildFormulaSheet(items, options as Options);
}

/** The largest number of columns. The number of a cell is `row * WIDTH + column`. */
const WIDTH = 16384;

type Store = {
	/** 0 no value, 1 a number, 2 a boolean, 3 another value. */
	tag: Uint8Array;
	num: Float64Array;
	other: FormulaValue[];
	dirty: Uint8Array;
	index: Int32Array;
	low: Int32Array;
	/** The rows with a cell to calculate. */
	pending: number[];
};

/** A range with fixed ends. `a` and `b` are row ids, and -1 is the whole column. */
type Block = {
	c0: number;
	c1: number;
	a: number;
	b: number;
	/** The cells with a formula that reads this range. */
	cells: Set<number>;
	/** The column formulas that read it. */
	columns: Set<number>;
	seen: number;
	done: number;
	visited: number;
	slot: number;
	index: number;
	low: number;
};

type Dependency =
	| { type: 'same'; column: number }
	| { type: 'cell'; column: number; id: number }
	| { type: 'block'; c0: number; c1: number; a: number; b: number }
	/** A range with one end at the row of a column formula, which is -2. */
	| { type: 'own'; c0: number; c1: number; a: number; b: number };

type Compiled = { tree: Node; run: (id: number) => Argument; deps: Dependency[] };

type Column = {
	field: string;
	get: (row: unknown) => unknown;
	formula?: Compiled;
	cells: Map<number, Compiled>;
	store?: Store;
	/** Column formulas that read this column in their own row. */
	sameRow: Set<number>;
	/** Column formulas that read this column through a range that moves with their row. */
	all: Set<number>;
	/** The cells that read one cell of this column. */
	single: Map<number, Set<number>>;
	ranges: Set<Block>;
	lookup?: (position: number) => Block[];
	seen: number;
};

type Options = {
	getKey?: (row: unknown) => Key;
	columns?: readonly string[];
	formulas?: Record<string, string>;
	functions?: Readonly<Record<string, FormulaFunction>>;
	computed?: Computed;
	timeZone?: 'local' | 'utc';
	now?: () => Date;
	maxRangeCells?: number;
};

/** Functions that a file of a spreadsheet marks as new. */
const NEW_IN_FILES = 'CONCAT DAYS IFNA IFS SWITCH TEXTJOIN XLOOKUP XOR';
/** Functions for which the order of the cells of a range has no effect. */
const UNORDERED =
	'AND AVERAGE COUNT COUNTA MAX MEDIAN MIN OR PRODUCT STDEV STDEVP SUM VAR VARP XOR';
const has = (list: string, name: string) => ` ${list} `.includes(` ${name} `);
/** The name of a function as a file of a spreadsheet writes it. */
export const nameInFiles = (name: string) => (has(NEW_IN_FILES, name) ? `_xlfn.${name}` : name);

/** The value of an item as a formula reads it. */
function toValue(raw: unknown): FormulaValue {
	if (typeof raw === 'number')
		return Number.isFinite(raw) ? raw : raw !== raw ? null : formulaError('#NUM!');
	if (typeof raw === 'string') return raw === '' ? null : raw;
	if (typeof raw === 'boolean') return raw;
	if (raw === null || raw === undefined) return null;
	if (typeof raw === 'bigint') {
		const n = Number(raw);
		return Number.isSafeInteger(n) ? n : formulaError('#NUM!');
	}
	if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? null : raw;
	return raw instanceof FormulaError ? raw : formulaError('#VALUE!');
}

const same = (a: unknown, b: unknown) =>
	Object.is(a, b) || (a instanceof Date && b instanceof Date && a.getTime() === b.getTime());

/** One operator between two values that are not errors. */
export function binaryValue(
	op: BinaryOperator,
	a: FormulaValue,
	b: FormulaValue,
	env: Environment
): FormulaValue {
	if (op === '&') {
		const x = toText(a, env);
		const y = toText(b, env);
		if (x instanceof FormulaError) return x;
		return y instanceof FormulaError ? y : textResult(x + y);
	}
	if (op === '=') return compare(a, b, env) === 0;
	if (op === '<>') return compare(a, b, env) !== 0;
	if (op === '<') return compare(a, b, env) < 0;
	if (op === '<=') return compare(a, b, env) <= 0;
	if (op === '>') return compare(a, b, env) > 0;
	if (op === '>=') return compare(a, b, env) >= 0;
	return arithmetic(op, a, b, env);
}

function arithmetic(
	op: BinaryOperator,
	left: FormulaValue,
	right: FormulaValue,
	env: Environment
): FormulaValue {
	const a = toNumber(left, env);
	if (a instanceof FormulaError) return a;
	const b = toNumber(right, env);
	if (b instanceof FormulaError) return b;
	let out: number;
	if (op === '+') out = a + b;
	else if (op === '-') out = a - b;
	else if (op === '*') out = a * b;
	else if (op === '/') {
		if (b === 0) return formulaError('#DIV/0!');
		out = a / b;
	} else {
		if (a === 0 && b < 0) return formulaError('#DIV/0!');
		out = a ** b;
	}
	if (!Number.isFinite(out)) return formulaError('#NUM!');
	// A date and a number of days give a date. Two dates give a number of days.
	const first = left instanceof Date;
	const second = right instanceof Date;
	const date = op === '+' ? first !== second : op === '-' && first && !second;
	return date ? dateOfSerial(out, env.utc) : out;
}

function buildFormulaSheet(initial: readonly unknown[], options: Options) {
	const getKey = options.getKey ?? ((row: unknown) => read(row, 'id') as Key);
	const clock = options.now ?? (() => new Date());
	const env: Environment = { utc: options.timeZone === 'utc', now: clock() };
	const limit = options.maxRangeCells ?? 10_000_000;
	const functions = builtins();
	const custom = new Set<string>();
	for (const [name, fn] of Object.entries(options.functions ?? {})) {
		functions.set(name.toUpperCase(), fn);
		custom.add(name.toUpperCase());
	}

	let items = initial;
	let n = items.length;
	// Each row has an id that stays when rows come and go. At the start, it is the position.
	let ids = new Int32Array(n);
	let pos = new Int32Array(n + 16).fill(-1);
	for (let i = 0; i < n; i++) ids[i] = pos[i] = i;
	let nextId = n;
	let byKey: Map<Key, number> | undefined;

	const cols: Column[] = [];
	const colIndex = new Map<string, number>();
	const names: string[] = [];
	const addColumn = (field: string): number => {
		let at = colIndex.get(field);
		if (at !== undefined) return at;
		if (cols.length === WIDTH) throw new Error(`A sheet has ${WIDTH} columns at most`);
		at = cols.length;
		colIndex.set(field, at);
		names.push(field);
		cols.push({
			field,
			get: getter(field, options.computed),
			cells: new Map(),
			sameRow: new Set(),
			all: new Set(),
			single: new Map(),
			ranges: new Set(),
			seen: 0
		});
		return at;
	};
	for (const field of options.columns ?? scalarFields(items)) addColumn(field);
	if (!options.columns) for (const c of options.computed ?? []) addColumn(c.id);
	for (const field in options.formulas) addColumn(field);
	/** A field that only a later row has. */
	const columnOf = (name: string): number | undefined => {
		const known = colIndex.get(name);
		if (known !== undefined || options.columns) return known;
		const found = items.some((row) => Object.prototype.hasOwnProperty.call(row, name));
		return found ? addColumn(name) : undefined;
	};

	const keys = (): Map<Key, number> => {
		if (byKey) return byKey;
		byKey = new Map();
		for (let p = 0; p < n; p++) {
			const key = getKey(items[p]);
			if (!byKey.has(key)) byKey.set(key, ids[p]);
		}
		return byKey;
	};
	const idOf = (key: Key): number | undefined => {
		const map = keys();
		const found = map.get(key);
		return found === undefined && typeof key === 'number' ? map.get(String(key)) : found;
	};

	const grow = (size: number) => {
		if (size <= pos.length) return;
		const length = Math.ceil(size * 1.25) + 16;
		const next = new Int32Array(length).fill(-1);
		next.set(pos);
		pos = next;
		for (const col of cols) if (col.store) resize(col.store, length);
	};
	const resize = (store: Store, length: number) => {
		const tag = new Uint8Array(length);
		tag.set(store.tag);
		const num = new Float64Array(length);
		num.set(store.num);
		const dirty = new Uint8Array(length);
		dirty.set(store.dirty);
		const index = new Int32Array(length);
		index.set(store.index);
		const low = new Int32Array(length);
		low.set(store.low);
		Object.assign(store, { tag, num, dirty, index, low });
	};
	const storeOf = (col: Column): Store =>
		(col.store ??= {
			tag: new Uint8Array(pos.length),
			num: new Float64Array(pos.length),
			other: [],
			dirty: new Uint8Array(pos.length),
			index: new Int32Array(pos.length),
			low: new Int32Array(pos.length),
			pending: []
		});
	/** The id of a key. A key without a row gets one, so that the reference works when the row comes. */
	const reserve = (key: Key): number => {
		let id = idOf(key);
		if (id === undefined) {
			id = nextId++;
			grow(nextId);
			keys().set(key, id);
		}
		return id;
	};

	const stored = (store: Store, id: number): FormulaValue => {
		const tag = store.tag[id];
		if (tag === 1) return store.num[id];
		if (tag === 3) return store.other[id];
		return tag === 2 ? store.num[id] !== 0 : null;
	};
	const write = (store: Store, id: number, v: FormulaValue) => {
		if (typeof v === 'number') {
			store.tag[id] = 1;
			store.num[id] = v;
		} else if (typeof v === 'boolean') {
			store.tag[id] = 2;
			store.num[id] = v ? 1 : 0;
		} else {
			store.tag[id] = 3;
			store.other[id] = v;
		}
	};
	const isFormula = (col: Column, id: number) =>
		col.formula !== undefined || (col.cells.size !== 0 && col.cells.has(id));
	const cellValue = (id: number, c: number): FormulaValue => {
		const col = cols[c];
		return isFormula(col, id) ? stored(col.store!, id) : toValue(col.get(items[pos[id]]));
	};

	// The values that the readers of a range share, for one calculation.
	let cache = new Map<string, unknown>();
	const span = (c0: number, c1: number, p0: number, p1: number): Argument => {
		const height = Math.max(0, p1 - p0 + 1);
		if (height * (c1 - c0 + 1) > limit) return formulaError('#VALUE!');
		return new Span(
			height,
			c1 - c0 + 1,
			(r, c) => cellValue(ids[p0 + r], c0 + c),
			`${c0},${c1},${p0},${p1}`,
			cache
		);
	};
	/** The positions of the first and the last row of a range, or `null` when an end has no row. */
	const interval = (a: number, b: number): [number, number] | null => {
		if (a === -1) return [0, n - 1];
		const x = pos[a];
		const y = pos[b];
		if (x < 0 || y < 0) return null;
		return x < y ? [x, y] : [y, x];
	};
	const rangeOf = (c0: number, c1: number, a: number, b: number): Argument => {
		const at = interval(a, b);
		return at ? span(c0, c1, at[0], at[1]) : formulaError('#REF!');
	};

	/** `own` is the row of a formula of a cell, and `null` for a formula of a column. */
	const rowId = (row: RowReference, own: number | null): number =>
		row === 'all' ? -1 : row === 'this' ? (own ?? -2) : reserve(row.key);

	function build(node: Node, own: number | null, deps: Dependency[]): (id: number) => Argument {
		switch (node.kind) {
			case 'value': {
				const value = node.value;
				return () => value;
			}
			case 'ref': {
				const column = node.column;
				const row = rowId(node.row, own);
				if (row === -2) {
					deps.push({ type: 'same', column });
					return (id) => cellValue(id, column);
				}
				if (own !== null && row >= 0) deps.push({ type: 'cell', column, id: row });
				else deps.push({ type: 'block', c0: column, c1: column, a: row, b: row });
				if (row === -1) return () => span(column, column, 0, n - 1);
				return () => (pos[row] < 0 ? formulaError('#REF!') : cellValue(row, column));
			}
			case 'range': {
				const c0 = Math.min(node.from.column, node.to.column);
				const c1 = Math.max(node.from.column, node.to.column);
				let a = rowId(node.from.row, own);
				let b = rowId(node.to.row, own);
				if (a === -1 || b === -1) a = b = -1;
				if (a === -2 && b === -2) {
					for (let column = c0; column <= c1; column++) deps.push({ type: 'same', column });
					return (id) => rangeOf(c0, c1, id, id);
				}
				if (a === -2 || b === -2) {
					deps.push({ type: 'own', c0, c1, a, b });
					return (id) => rangeOf(c0, c1, a === -2 ? id : a, b === -2 ? id : b);
				}
				deps.push({ type: 'block', c0, c1, a, b });
				return () => rangeOf(c0, c1, a, b);
			}
			case 'group':
				return build(node.inner, own, deps);
			case 'unary': {
				const inner = build(node.inner, own, deps);
				const op = node.op;
				if (op === '+') return (id) => single(inner(id));
				const factor = op === '-' ? -1 : 0.01;
				return (id) => {
					const v = toNumber(single(inner(id)), env);
					return v instanceof FormulaError ? v : v * factor;
				};
			}
			case 'binary': {
				const left = build(node.left, own, deps);
				const right = build(node.right, own, deps);
				const op = node.op;
				return (id) => {
					const a = single(left(id));
					if (a instanceof FormulaError) return a;
					const b = single(right(id));
					if (b instanceof FormulaError) return b;
					return binaryValue(op, a, b, env);
				};
			}
			case 'call': {
				const def = functions.get(node.name);
				const args = node.args.map((arg) => {
					// A function that reads ranges gets one cell as a range too.
					if (def?.ranges && arg.kind === 'ref' && arg.row !== 'all') {
						const range: Node = { kind: 'range', from: arg, to: arg, depth: 1 };
						return build(range, own, deps);
					}
					return build(arg, own, deps);
				});
				if (!def) return () => formulaError('#NAME?');
				if (args.length < def.min || args.length > def.max) {
					const count = def.min === def.max ? `${def.min}` : `${def.min} to ${def.max}`;
					throw new FormulaSyntaxError(`${node.name} takes ${count} arguments`, 0);
				}
				const { lazy, call } = def;
				if (lazy) {
					return (id) =>
						lazy(
							args.map((arg) => () => arg(id)),
							env
						);
				}
				return (id) => {
					const values = new Array<Argument>(args.length);
					for (let i = 0; i < args.length; i++) values[i] = args[i](id);
					return call!(values, env);
				};
			}
		}
	}

	const compile = (tree: Node, own: number | null): Compiled => {
		const deps: Dependency[] = [];
		const run = build(tree, own, deps);
		return { tree, run, deps };
	};

	const blocks = new Map<string, Block>();
	const newBlock = (c0: number, c1: number, a: number, b: number): Block => ({
		c0,
		c1,
		a,
		b,
		cells: new Set(),
		columns: new Set(),
		seen: 0,
		done: 0,
		visited: 0,
		slot: 0,
		index: 0,
		low: 0
	});

	/** Adds or removes the reverse edges of a formula. `id` is `null` for a formula of a column. */
	const link = (c: number, id: number | null, compiled: Compiled, add: boolean) => {
		const node = id === null ? -1 : id * WIDTH + c;
		for (const dep of compiled.deps) {
			if (dep.type === 'same') {
				if (add) cols[dep.column].sameRow.add(c);
				else cols[dep.column].sameRow.delete(c);
			} else if (dep.type === 'own') {
				for (let x = dep.c0; x <= dep.c1; x++) {
					if (add) cols[x].all.add(c);
					else cols[x].all.delete(c);
				}
			} else if (dep.type === 'cell') {
				const single = cols[dep.column].single;
				let found = single.get(dep.id);
				if (add) {
					if (!found) single.set(dep.id, (found = new Set()));
					found.add(node);
				} else if (found?.delete(node) && !found.size) single.delete(dep.id);
			} else {
				const name = `${dep.c0},${dep.c1},${dep.a},${dep.b}`;
				let block = blocks.get(name);
				if (!block) {
					if (!add) continue;
					blocks.set(name, (block = newBlock(dep.c0, dep.c1, dep.a, dep.b)));
					for (let x = dep.c0; x <= dep.c1; x++) {
						cols[x].ranges.add(block);
						cols[x].lookup = undefined;
					}
				}
				const owners = id === null ? block.columns : block.cells;
				const owner = id === null ? c : node;
				if (add) owners.add(owner);
				else owners.delete(owner);
				if (!block.cells.size && !block.columns.size) {
					blocks.delete(name);
					for (let x = dep.c0; x <= dep.c1; x++) {
						cols[x].ranges.delete(block);
						cols[x].lookup = undefined;
					}
				}
			}
		}
	};

	/** The ranges of a column that hold a position. A tree of the last rows finds them. */
	const lookupOf = (col: Column) => {
		const whole: Block[] = [];
		const list: [from: number, to: number, block: Block][] = [];
		for (const block of col.ranges) {
			if (block.a === -1) whole.push(block);
			else {
				const at = interval(block.a, block.b);
				if (at) list.push([at[0], at[1], block]);
			}
		}
		list.sort((x, y) => x[0] - y[0]);
		let size = 1;
		while (size < list.length) size *= 2;
		const last = new Int32Array(size * 2).fill(-1);
		for (let i = 0; i < list.length; i++) last[size + i] = list[i][1];
		for (let i = size - 1; i > 0; i--) last[i] = Math.max(last[i * 2], last[i * 2 + 1]);
		return (position: number): Block[] => {
			let end = 0;
			for (let high = list.length; end < high;) {
				const middle = (end + high) >> 1;
				if (list[middle][0] <= position) end = middle + 1;
				else high = middle;
			}
			const out = whole.slice();
			const visit = (node: number, from: number, width: number) => {
				if (from >= end || last[node] < position) return;
				if (width === 1) out.push(list[from][2]);
				else {
					visit(node * 2, from, width / 2);
					visit(node * 2 + 1, from + width / 2, width / 2);
				}
			};
			visit(1, 0, size);
			return out;
		};
	};

	// The cells to calculate. `mark` separates one change from the next one.
	let mark = 0;
	const queue: number[] = [];
	const setDirty = (store: Store, id: number) => {
		if (store.dirty[id]) return false;
		store.dirty[id] = 1;
		store.pending.push(id);
		return true;
	};
	const dirty = (node: number) => {
		const c = node % WIDTH;
		const id = (node - c) / WIDTH;
		const col = cols[c];
		if (pos[id] >= 0 && isFormula(col, id) && setDirty(col.store!, id)) queue.push(node);
	};
	/** All cells of a column changed. */
	const dirtyColumn = (c: number) => {
		const col = cols[c];
		if (col.seen === mark) return;
		col.seen = mark;
		if (col.formula) {
			const store = col.store!;
			for (let p = 0; p < n; p++) if (!col.cells.has(ids[p])) setDirty(store, ids[p]);
		}
		col.sameRow.forEach(dirtyColumn);
		col.all.forEach(dirtyColumn);
		for (const readers of col.single.values()) readers.forEach(dirty);
		col.ranges.forEach(dirtyBlock);
	};
	const dirtyBlock = (block: Block) => {
		if (block.seen === mark) return;
		block.seen = mark;
		block.cells.forEach(dirty);
		block.columns.forEach(dirtyColumn);
	};
	/** One cell changed: marks its readers. */
	const changed = (id: number, c: number) => {
		const col = cols[c];
		for (const other of col.sameRow) dirty(id * WIDTH + other);
		col.all.forEach(dirtyColumn);
		col.single.get(id)?.forEach(dirty);
		if (col.ranges.size && pos[id] >= 0)
			for (const block of (col.lookup ??= lookupOf(col))(pos[id])) dirtyBlock(block);
	};
	const drain = () => {
		while (queue.length) {
			const node = queue.pop()!;
			changed((node - (node % WIDTH)) / WIDTH, node % WIDTH);
		}
	};

	const calculate = (compiled: Compiled, store: Store, id: number) => {
		let v: FormulaValue;
		try {
			v = single(compiled.run(id));
		} catch {
			v = formulaError('#VALUE!');
		}
		if (v === null) v = 0;
		else if (typeof v === 'number' && !Number.isFinite(v)) v = formulaError('#NUM!');
		write(store, id, v);
		store.dirty[id] = 0;
	};

	const pending = (c: number) => (cols[c].store?.pending.length ?? 0) > 0;
	/** `true` when no cell that the column formula reads waits for its value. */
	const ready = (compiled: Compiled) =>
		compiled.deps.every((dep) => {
			if (dep.type === 'same' || dep.type === 'cell') return !pending(dep.column);
			for (let c = dep.c0; c <= dep.c1; c++) if (pending(c)) return false;
			return true;
		});

	function evaluate(): number {
		cache = new Map();
		let count = 0;
		let waiting = cols.filter((col) => col.store?.pending.length);
		// A whole column goes first when all that it reads has a value: no search of the graph.
		for (let progress = true; progress;) {
			progress = false;
			waiting = waiting.filter((col) => {
				const compiled = col.formula;
				if (!compiled || col.cells.size || !ready(compiled)) return true;
				const store = col.store!;
				for (const id of store.pending) {
					if (!store.dirty[id]) continue;
					calculate(compiled, store, id);
					count++;
				}
				store.pending = [];
				progress = true;
				return false;
			});
		}
		if (waiting.length) count += connected(waiting);
		return count;
	}

	/**
	 * Tarjan's algorithm without recursion, over the cells to calculate. It gives each group of cells
	 * that depend on each other after the cells that it reads, so it also gives the order.
	 */
	function connected(waiting: Column[]): number {
		const pass = ++mark;
		let count = 0;
		let counter = 0;
		/** A node is a cell, or `-1 - slot` for a range. */
		const active: Block[] = [];
		const frames: number[] = [];
		const cursors: number[] = [];
		const stack: number[] = [];
		const loops = new Set<number>();
		const NONE = Number.MIN_SAFE_INTEGER;

		const enter = (block: Block) => {
			if (block.visited !== pass) {
				block.visited = pass;
				block.index = 0;
				block.slot = active.push(block) - 1;
			}
			return -1 - block.slot;
		};
		const next = (node: number): number => {
			const top = cursors.length - 1;
			let cursor = cursors[top];
			if (node >= 0) {
				const c = node % WIDTH;
				const id = (node - c) / WIDTH;
				const { deps } = cols[c].cells.get(id) ?? cols[c].formula!;
				while (cursor < deps.length) {
					const dep = deps[cursor++];
					cursors[top] = cursor;
					if (dep.type === 'same') {
						if (cols[dep.column].store?.dirty[id]) return id * WIDTH + dep.column;
					} else if (dep.type === 'cell') {
						if (cols[dep.column].store?.dirty[dep.id]) return dep.id * WIDTH + dep.column;
					} else {
						let block: Block;
						if (dep.type === 'block') block = blocks.get(`${dep.c0},${dep.c1},${dep.a},${dep.b}`)!;
						else {
							const a = dep.a === -2 ? id : dep.a;
							block = newBlock(dep.c0, dep.c1, a, dep.b === -2 ? id : dep.b);
						}
						if (block.done === pass) continue;
						for (let x = block.c0; x <= block.c1; x++) if (pending(x)) return enter(block);
					}
				}
				return NONE;
			}
			const block = active[-1 - node];
			const at = interval(block.a, block.b);
			if (!at) return NONE;
			const width = block.c1 - block.c0 + 1;
			const size = (at[1] - at[0] + 1) * width;
			while (cursor < size) {
				const id = ids[at[0] + Math.floor(cursor / width)];
				const c = block.c0 + (cursor % width);
				cursor++;
				if (cols[c].store?.dirty[id]) {
					cursors[top] = cursor;
					return id * WIDTH + c;
				}
			}
			return NONE;
		};

		const indexOf = (node: number) => {
			if (node < 0) return active[-1 - node].index;
			const c = node % WIDTH;
			return cols[c].store!.index[(node - c) / WIDTH];
		};
		const lowOf = (node: number) => {
			if (node < 0) return active[-1 - node].low;
			const c = node % WIDTH;
			return cols[c].store!.low[(node - c) / WIDTH];
		};
		const setLow = (node: number, low: number) => {
			if (node < 0) active[-1 - node].low = low;
			else {
				const c = node % WIDTH;
				cols[c].store!.low[(node - c) / WIDTH] = low;
			}
		};
		const visit = (node: number) => {
			counter++;
			if (node < 0) active[-1 - node].index = counter;
			else {
				const c = node % WIDTH;
				cols[c].store!.index[(node - c) / WIDTH] = counter;
			}
			setLow(node, counter);
			stack.push(node);
			frames.push(node);
			cursors.push(0);
		};
		const finish = (node: number, cycle: boolean) => {
			if (node < 0) {
				active[-1 - node].done = pass;
				return;
			}
			const c = node % WIDTH;
			const id = (node - c) / WIDTH;
			const col = cols[c];
			const store = col.store!;
			store.index[id] = 0;
			if (cycle) {
				write(store, id, formulaError('#CIRC!'));
				store.dirty[id] = 0;
			} else calculate(col.cells.get(id) ?? col.formula!, store, id);
			count++;
		};

		for (const col of waiting) {
			const c = colIndex.get(col.field)!;
			const store = col.store!;
			for (const root of store.pending) {
				if (!store.dirty[root]) continue;
				visit(root * WIDTH + c);
				while (frames.length) {
					const node = frames[frames.length - 1];
					const target = next(node);
					if (target !== NONE) {
						if (target === node) loops.add(node);
						const index = indexOf(target);
						if (!index) visit(target);
						else if (index < lowOf(node)) setLow(node, index);
						continue;
					}
					frames.pop();
					cursors.pop();
					const low = lowOf(node);
					if (low === indexOf(node)) {
						if (stack[stack.length - 1] === node && !loops.has(node)) {
							stack.pop();
							finish(node, false);
						} else {
							let member: number;
							do finish((member = stack.pop()!), true);
							while (member !== node);
						}
					}
					const parent = frames[frames.length - 1];
					if (frames.length && low < lowOf(parent)) setLow(parent, low);
				}
			}
		}
		for (const col of waiting) col.store!.pending = [];
		return count;
	}

	const recalculate = () => {
		env.now = clock();
		mark++;
		for (let c = 0; c < cols.length; c++) {
			const col = cols[c];
			if (!col.formula && !col.cells.size) continue;
			const store = col.store!;
			if (col.formula) for (let p = 0; p < n; p++) setDirty(store, ids[p]);
			else for (const id of col.cells.keys()) if (pos[id] >= 0) setDirty(store, id);
		}
		return evaluate();
	};

	/** The reference for `B2`, by the order of the view. */
	const context = (own: number | null, view?: readonly Key[]): ParseContext => ({
		column: columnOf,
		cell:
			own === null
				? undefined
				: (column, row, fixed) => {
						if (column >= cols.length || row < 0 || row >= (view?.length ?? n)) return null;
						const key = view ? view[row] : getKey(items[row]);
						const target = fixed ? { key, fixed } : idOf(key) === own ? 'this' : { key };
						return { kind: 'ref', column, row: target, depth: 1 };
					}
	});

	const failure = (error: unknown, index: number): FormulaChange => {
		if (!(error instanceof FormulaSyntaxError)) throw error;
		return { ok: false, message: error.message, position: error.position, index };
	};

	const setFormulas = (
		list: readonly CellFormula<Key, string>[],
		view?: readonly Key[]
	): FormulaChange => {
		const ready: [c: number, id: number, compiled: Compiled | null][] = [];
		for (let index = 0; index < list.length; index++) {
			const { key, field, formula } = list[index];
			const id = idOf(key);
			const c = columnOf(field);
			if (id === undefined || pos[id] < 0 || c === undefined) {
				const message = c === undefined ? `Unknown field "${field}"` : `No row has key ${key}`;
				return { ok: false, message, position: 0, index };
			}
			try {
				const compiled = formula === null ? null : compile(parse(formula, context(id, view)), id);
				ready.push([c, id, compiled]);
			} catch (error) {
				return failure(error, index);
			}
		}
		mark++;
		for (const [c, id, compiled] of ready) {
			const col = cols[c];
			const old = col.cells.get(id);
			if (old) link(c, id, old, false);
			if (compiled) {
				storeOf(col);
				col.cells.set(id, compiled);
				link(c, id, compiled, true);
				dirty(id * WIDTH + c);
			} else if (old) {
				col.cells.delete(id);
				if (col.formula) dirty(id * WIDTH + c);
				else {
					col.store!.tag[id] = 0;
					changed(id, c);
				}
			}
		}
		drain();
		return { ok: true, recalculated: evaluate() };
	};

	const installColumn = (c: number, compiled: Compiled | undefined) => {
		const col = cols[c];
		if (col.formula) link(c, null, col.formula, false);
		col.formula = compiled;
		if (compiled) {
			storeOf(col);
			link(c, null, compiled, true);
		}
	};

	const setColumnFormula = (field: string, formula: string | null): FormulaChange => {
		const c = columnOf(field);
		if (c === undefined)
			return { ok: false, message: `Unknown field "${field}"`, position: 0, index: 0 };
		let compiled: Compiled | undefined;
		try {
			if (formula !== null) compiled = compile(parse(formula, context(null)), null);
		} catch (error) {
			return failure(error, 0);
		}
		installColumn(c, compiled);
		const col = cols[c];
		if (!compiled && col.store)
			for (let p = 0; p < n; p++) if (!col.cells.has(ids[p])) col.store.tag[ids[p]] = 0;
		mark++;
		dirtyColumn(c);
		drain();
		return { ok: true, recalculated: evaluate() };
	};

	/**
	 * The tree after the removal of rows: an end of a range goes to the next row inside it, as in a
	 * spreadsheet.
	 */
	const shrink = (
		node: Node,
		own: number | null,
		replace: (a: number, b: number) => Key | undefined
	): Node => {
		if (node.kind === 'range') {
			const end = (side: ReferenceNode, other: ReferenceNode): ReferenceNode => {
				if (typeof side.row !== 'object') return side;
				const a = idOf(side.row.key)!;
				const b = typeof other.row === 'object' ? idOf(other.row.key)! : (own ?? a);
				const key = replace(a, b);
				return key === undefined ? side : { ...side, row: { key } };
			};
			return { ...node, from: end(node.from, node.to), to: end(node.to, node.from) };
		}
		if (node.kind === 'group' || node.kind === 'unary')
			return { ...node, inner: shrink(node.inner, own, replace) };
		if (node.kind === 'binary') {
			return {
				...node,
				left: shrink(node.left, own, replace),
				right: shrink(node.right, own, replace)
			};
		}
		return node.kind === 'call'
			? { ...node, args: node.args.map((arg) => shrink(arg, own, replace)) }
			: node;
	};

	function apply({ items: next, added, updated, removed }: RowChange<unknown>): number {
		const before = items;
		const structural = added.length > 0 || removed.length > 0;
		// The columns that a formula reads.
		const readers: number[] = [];
		const written: number[] = [];
		for (let c = 0; c < cols.length; c++) {
			const col = cols[c];
			if (col.sameRow.size || col.all.size || col.single.size || col.ranges.size) readers.push(c);
			if (col.formula || col.cells.size) written.push(c);
		}
		mark++;
		if (!structural) {
			items = next;
			for (const p of updated) {
				const row = next[p];
				const old = before[p];
				if (row === old) continue;
				for (const c of readers) if (!same(cols[c].get(old), cols[c].get(row))) changed(ids[p], c);
			}
			drain();
			return evaluate();
		}

		const oldIds = ids;
		const oldPos = pos.slice();
		const intervals = new Map<Block, [number, number] | null>();
		for (const block of blocks.values()) intervals.set(block, interval(block.a, block.b));
		const addedKeys = byKey ? added.map((p) => getKey(next[p])) : [];
		// A key that goes and comes in one change is a row that moves.
		const moved = new Map<Key, number>();
		if (byKey) for (const p of removed) moved.set(getKey(before[p]), oldIds[p]);

		const newIds = new Int32Array(next.length);
		const used = new Set<number>();
		for (let i = 0, a = 0, r = 0, o = 0; i < next.length; i++) {
			if (added[a] !== i) {
				while (removed[r] === o) {
					r++;
					o++;
				}
				newIds[i] = oldIds[o++];
				continue;
			}
			let id: number | undefined;
			if (byKey) {
				const key = addedKeys[a];
				id = moved.get(key);
				const dormant = byKey.get(key);
				if (id === undefined && dormant !== undefined && oldPos[dormant] < 0) id = dormant;
				if (id !== undefined && used.has(id)) id = undefined;
			}
			if (id === undefined) {
				id = nextId++;
				if (byKey && !byKey.has(addedKeys[a])) byKey.set(addedKeys[a], id);
			} else byKey!.set(addedKeys[a], id);
			used.add(id);
			newIds[i] = id;
			a++;
		}
		grow(nextId);

		// The values of the updated rows before the change.
		const olds = updated.map((p) => before[oldPos[newIds[p]]]);
		for (const p of removed) pos[oldIds[p]] = -1;
		items = next;
		ids = newIds;
		n = next.length;
		for (let i = 0; i < n; i++) pos[ids[i]] = i;
		for (const col of cols) col.lookup = undefined;

		const gone = new Set<number>();
		for (const p of removed) if (pos[oldIds[p]] < 0) gone.add(oldIds[p]);

		for (const id of gone) for (const c of readers) changed(id, c);
		for (const p of added) {
			const id = ids[p];
			for (const c of written) dirty(id * WIDTH + c);
			for (const c of readers) if (!isFormula(cols[c], id)) changed(id, c);
		}
		for (let u = 0; u < updated.length; u++) {
			const id = ids[updated[u]];
			for (const c of readers)
				if (!same(cols[c].get(olds[u]), cols[c].get(next[updated[u]]))) changed(id, c);
		}

		// A range changes when a row comes into it or goes out of it.
		const inside = (list: readonly number[], from: number, to: number) => {
			let low = 0;
			for (let high = list.length; low < high;) {
				const middle = (low + high) >> 1;
				if (list[middle] < from) low = middle + 1;
				else high = middle;
			}
			return low < list.length && list[low] <= to;
		};
		for (const block of blocks.values()) {
			const was = intervals.get(block);
			const now = interval(block.a, block.b);
			if (
				block.a === -1 ||
				!was !== !now ||
				(was &&
					now &&
					(was[1] - was[0] !== now[1] - now[0] ||
						inside(added, now[0], now[1]) ||
						inside(removed, was[0], was[1])))
			)
				dirtyBlock(block);
		}

		if (gone.size) {
			const replace = (a: number, b: number): Key | undefined => {
				if (!gone.has(a)) return undefined;
				const from = oldPos[a];
				const step = oldPos[b] >= from || oldPos[b] < 0 ? 1 : -1;
				const stop = oldPos[b] < 0 ? (step > 0 ? before.length - 1 : 0) : oldPos[b];
				for (let p = from + step; (stop - p) * step >= 0; p += step)
					if (!gone.has(oldIds[p])) return getKey(before[p]);
				return undefined;
			};
			const lost = (dep: Dependency) =>
				(dep.type === 'block' || dep.type === 'own') && (gone.has(dep.a) || gone.has(dep.b));
			for (let c = 0; c < cols.length; c++) {
				const col = cols[c];
				if (col.formula?.deps.some(lost)) {
					installColumn(c, compile(shrink(col.formula.tree, null, replace), null));
					dirtyColumn(c);
				}
				for (const [id, compiled] of col.cells) {
					if (pos[id] < 0 || !compiled.deps.some(lost)) continue;
					link(c, id, compiled, false);
					const fresh = compile(shrink(compiled.tree, id, replace), id);
					col.cells.set(id, fresh);
					link(c, id, fresh, true);
					dirty(id * WIDTH + c);
				}
			}
		}
		drain();
		return evaluate();
	}

	for (const [field, formula] of Object.entries(options.formulas ?? {})) {
		const c = colIndex.get(field)!;
		installColumn(c, compile(parse(formula, context(null)), null));
	}
	recalculate();

	/** The row id and the column of a cell. `undefined` when the row or the field does not exist. */
	const locate = (key: Key, field: string) => {
		const id = idOf(key);
		const c = colIndex.get(field);
		return id === undefined || pos[id] < 0 || c === undefined ? undefined : { id, c };
	};
	const value = (id: number, c: number): unknown => {
		const col = cols[c];
		return isFormula(col, id) ? stored(col.store!, id) : col.get(items[pos[id]]);
	};
	const compiledAt = (id: number, c: number) => cols[c].cells.get(id) ?? cols[c].formula;

	const fieldWriter: Writer = {
		reference: (node) =>
			node.kind === 'ref'
				? fieldText(names[node.column], node.row)
				: `${fieldText(names[node.from.column], node.from.row)}:${fieldText(names[node.to.column], node.to.row)}`,
		name: (name) => name
	};

	/**
	 * Writes references for one order of rows and columns. `lineOf` gives the line of a row id, from 1,
	 * and `columnAt` gives the letter position of a column.
	 */
	const a1Writer = (
		lineOf: (id: number) => number | undefined,
		columnAt: (c: number) => number | undefined,
		forFile: boolean
	) => {
		const known = new Map<string, string | null>();
		const cells = (node: ReferenceNode | RangeNodeOfTree, own: number, unordered: boolean) => {
			const from = node.kind === 'ref' ? node : node.from;
			const to = node.kind === 'ref' ? node : node.to;
			const resolve = (row: RowReference) =>
				row === 'all' ? -1 : row === 'this' ? own : (idOf(row.key) ?? -3);
			const a = resolve(from.row);
			const b = resolve(to.row);
			if (node.kind === 'ref' && a >= 0) {
				const line = pos[a] < 0 ? undefined : lineOf(a);
				const letter = columnAt(node.column);
				const fixed = typeof node.row === 'object' && node.row.fixed ? '$' : '';
				return line === undefined || letter === undefined
					? null
					: `${columnLetters(letter)}${fixed}${line}`;
			}
			if (a === -3 || b === -3) return null;
			const at = a === -1 || b === -1 ? interval(-1, -1) : interval(a, b);
			if (!at || at[1] < at[0]) return null;
			const name = `${from.column},${to.column},${at[0]},${at[1]},${unordered}`;
			let found = known.get(name);
			if (found !== undefined) return found;
			found = rectangle(from.column, to.column, at, unordered);
			known.set(name, found);
			return found;
		};
		const rectangle = (
			first: number,
			last: number,
			[p0, p1]: [number, number],
			unordered: boolean
		): string | null => {
			const letters: number[] = [];
			for (let c = Math.min(first, last); c <= Math.max(first, last); c++) {
				const letter = columnAt(c);
				if (letter === undefined) return null;
				letters.push(letter);
			}
			const lines: number[] = [];
			for (let p = p0; p <= p1; p++) {
				const line = lineOf(ids[p]);
				if (line === undefined) return null;
				lines.push(line);
			}
			const text = (x0: number, x1: number, y0: number, y1: number) =>
				x0 === x1 && y0 === y1
					? `${columnLetters(x0)}${y0}`
					: `${columnLetters(x0)}${y0}:${columnLetters(x1)}${y1}`;
			const run = (list: number[]) => list.every((v, i) => v === list[0] + i);
			if (run(letters) && run(lines))
				return text(letters[0], letters[letters.length - 1], lines[0], lines[lines.length - 1]);
			if (!unordered) return null;
			const runs = (list: number[]) => {
				const sorted = [...list].sort((x, y) => x - y);
				const out: [number, number][] = [];
				for (const v of sorted) {
					const last = out[out.length - 1];
					if (last && v === last[1] + 1) last[1] = v;
					else out.push([v, v]);
				}
				return out;
			};
			const columns = runs(letters);
			const rows = runs(lines);
			// A function of a file takes 255 arguments at most.
			if (columns.length * rows.length > 200) return null;
			return columns.flatMap(([x0, x1]) => rows.map(([y0, y1]) => text(x0, x1, y0, y1))).join(',');
		};
		return (tree: Node, own: number): string | null =>
			print(tree, {
				reference: (node, inside) =>
					cells(node, own, inside !== undefined && has(UNORDERED, inside) && !custom.has(inside)),
				name: (name) => {
					if (!forFile) return name;
					if (custom.has(name) || !functions.has(name)) return null;
					return nameInFiles(name);
				}
			});
	};

	const accessor = (field: string) => {
		const c = colIndex.get(field) ?? addColumn(field);
		return (row: unknown): unknown => {
			const col = cols[c];
			if (col.formula || col.cells.size) {
				const id = idOf(getKey(row));
				if (id !== undefined && pos[id] >= 0 && isFormula(col, id)) return stored(col.store!, id);
			}
			return col.get(row);
		};
	};

	function xlsxColumns(
		fields: readonly string[] = names,
		{
			indexes,
			headerLines = 1,
			// A field that the sheet does not know stays out of the sheet.
			lenient
		}: { indexes?: Uint32Array; headerLines?: number; lenient?: boolean } = {}
	) {
		const lines = new Int32Array(nextId);
		const count = indexes ? indexes.length : n;
		for (let i = 0; i < count; i++) {
			// An index without a row, such as the line of a group, has no id.
			const id = ids[indexes ? indexes[i] : i];
			if (id !== undefined) lines[id] = headerLines + i + 1;
		}
		const letters = new Map(fields.map((field, i) => [colIndex.get(field), i]));
		const write = a1Writer(
			(id) => lines[id] || undefined,
			(c) => letters.get(c),
			true
		);
		return fields.map((field) => {
			if (lenient && !colIndex.has(field))
				return { header: field, value: (): CellValue => undefined };
			const c = colIndex.get(field) ?? addColumn(field);
			const col = cols[c];
			let date = false;
			if (col.formula || col.cells.size) {
				for (let p = 0; p < n; p++) {
					if (!isFormula(col, ids[p])) continue;
					const v = stored(col.store!, ids[p]);
					if (v === null) continue;
					date = v instanceof Date;
					break;
				}
			}
			const cell = (row: unknown): CellValue => {
				const id = idOf(getKey(row));
				const compiled =
					id !== undefined && pos[id] >= 0 && isFormula(col, id) ? compiledAt(id, c) : undefined;
				if (!compiled) {
					const raw = col.get(row);
					// An object must not become a formula or a link.
					return typeof raw === 'object' && raw !== null && !(raw instanceof Date)
						? JSON.stringify(raw)
						: (raw as CellValue);
				}
				const result = stored(col.store!, id!);
				const formula = write(compiled.tree, id!);
				if (formula === null) return result instanceof FormulaError ? result.code : result;
				if (result instanceof Date) return { formula, value: serialOf(result, env.utc) };
				return result instanceof FormulaError || result === null
					? { formula }
					: { formula, value: result };
			};
			return { header: field, value: cell, ...(date ? { format: 'date' as const } : {}) };
		});
	}

	/**
	 * Takes a new list of the items, without a list of its changes. The keys tell which rows are new, which
	 * ones have a new object and which ones went away.
	 */
	function setItems(next: readonly unknown[]): number {
		if (next === items) return 0;
		const before = items;
		const added: number[] = [];
		const updated: number[] = [];
		const removed: number[] = [];
		let same = next.length === before.length;
		for (let i = 0; same && i < next.length; i++) {
			if (next[i] === before[i]) continue;
			if (getKey(next[i]) === getKey(before[i])) updated.push(i);
			else same = false;
		}
		if (!same) {
			updated.length = 0;
			// The ids of the rows that only moved stay with their keys.
			keys();
			const at = new Map<Key, number>();
			for (let p = 0; p < before.length; p++) at.set(getKey(before[p]), p);
			// The rows that keep their order stay. A row out of order goes away and comes again.
			let last = -1;
			for (let i = 0; i < next.length; i++) {
				const p = at.get(getKey(next[i]));
				if (p === undefined || p <= last) {
					added.push(i);
					continue;
				}
				for (let q = last + 1; q < p; q++) removed.push(q);
				if (next[i] !== before[p]) updated.push(i);
				last = p;
			}
			for (let q = last + 1; q < before.length; q++) removed.push(q);
		}
		return apply({ items: next, added, updated, removed });
	}

	/**
	 * The formula of one cell for a copy of it on a different cell. A row with a key moves as many lines of
	 * `view` as the cell moves.
	 */
	function copy(
		from: { key: Key; field: string },
		to: { key: Key; field: string },
		view?: readonly Key[]
	): string | undefined {
		const at = locate(from.key, from.field);
		const compiled = at && compiledAt(at.id, at.c);
		if (!compiled) return undefined;
		const order = view ?? items.map(getKey);
		const lines = new Map<number, number>();
		for (let p = 0; p < order.length; p++) {
			const id = idOf(order[p]);
			if (id !== undefined) lines.set(id, p);
		}
		const target = idOf(to.key);
		const by =
			(target === undefined ? NaN : (lines.get(target) ?? NaN)) - (lines.get(at.id) ?? NaN);
		const lost: Node = { kind: 'value', value: formulaError('#REF!'), depth: 1 };
		const moved = (node: ReferenceNode): ReferenceNode | undefined => {
			const row = node.row;
			if (typeof row !== 'object' || row.fixed || !by) return node;
			const line = lines.get(idOf(row.key)!);
			const key = line === undefined ? undefined : order[line + by];
			return key === undefined ? undefined : { ...node, row: { key } };
		};
		const shift = (node: Node): Node => {
			if (node.kind === 'ref') return moved(node) ?? lost;
			if (node.kind === 'range') {
				const a = moved(node.from);
				const b = moved(node.to);
				return a && b ? { ...node, from: a, to: b } : lost;
			}
			if (node.kind === 'group' || node.kind === 'unary')
				return { ...node, inner: shift(node.inner) };
			if (node.kind === 'binary')
				return { ...node, left: shift(node.left), right: shift(node.right) };
			return node.kind === 'call' ? { ...node, args: node.args.map(shift) } : node;
		};
		return `=${print(shift(compiled.tree), fieldWriter)}`;
	}

	return {
		columns: names,
		functions: functions as ReadonlyMap<string, FormulaFunction>,
		setItems,
		copy,
		/** Where the formula of a cell comes from. `undefined` for a value of the items. */
		kind: (key: Key, field: string): 'cell' | 'column' | undefined => {
			const c = colIndex.get(field);
			if (c === undefined) return undefined;
			const col = cols[c];
			if (!col.formula && !col.cells.size) return undefined;
			const id = idOf(key);
			if (id === undefined || pos[id] < 0) return undefined;
			return col.cells.has(id) ? 'cell' : col.formula ? 'column' : undefined;
		},
		/** Why a text is not a formula, without a change. `undefined` for a correct one. */
		check: (key: Key, formula: string, view?: readonly Key[]) => {
			const id = idOf(key);
			try {
				compile(parse(formula, context(id ?? null, view)), id ?? null);
			} catch (error) {
				return failure(error, 0) as Extract<FormulaChange, { ok: false }>;
			}
		},
		value: (key: Key, field: string) => {
			const at = locate(key, field);
			return at ? value(at.id, at.c) : undefined;
		},
		valueAt: (index: number, field: string) => {
			const c = colIndex.get(field);
			return c !== undefined && index >= 0 && index < n ? value(ids[index], c) : undefined;
		},
		formula: (key: Key, field: string) => {
			const at = locate(key, field);
			const compiled = at && compiledAt(at.id, at.c);
			return compiled ? `=${print(compiled.tree, fieldWriter)}` : undefined;
		},
		columnFormula: (field: string) => {
			const c = colIndex.get(field);
			const compiled = c === undefined ? undefined : cols[c].formula;
			return compiled ? `=${print(compiled.tree, fieldWriter)}` : undefined;
		},
		a1: (key: Key, field: string, view?: readonly Key[]) => {
			const at = locate(key, field);
			const compiled = at && compiledAt(at.id, at.c);
			if (!compiled) return undefined;
			let lineOf = (id: number): number | undefined => pos[id] + 1;
			if (view) {
				const lines = new Map(view.map((k, i) => [idOf(k), i + 1]));
				lineOf = (id) => lines.get(id);
			}
			const text = a1Writer(lineOf, (c) => c, false)(compiled.tree, at.id);
			return text === null ? undefined : `=${text}`;
		},
		setFormula: (
			key: Key,
			field: string,
			formula: string | null,
			view?: readonly Key[]
		): FormulaChange => setFormulas([{ key, field, formula }], view),
		setFormulas,
		setColumnFormula,
		apply,
		recalculate,
		accessor,
		numberAccessor: (field: string) => {
			const of = accessor(field);
			return (row: unknown): number | null => {
				const v = of(row);
				return typeof v === 'number' ? v : typeof v === 'bigint' ? Number(v) : null;
			};
		},
		xlsxColumns
	};
}

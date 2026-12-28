/**
 * The logic of cell edits, without the DOM: the draft of one cell, the checks of values, batches of cells,
 * optimistic values, and undo. It never changes the items: it gives each change to `onEdit`.
 */
import type { ComputedColumn, WithComputed } from './computed.js';
import { createHistory, type Patch } from './history.js';
import type { Area, Field, IsoDate, Key, Value } from './types.js';
import { isBlank, isIsoDate, read } from './values.js';

/** The part of the Standard Schema interface, version 1, that the editor reads. */
export type StandardSchema<Input = unknown, Output = Input> = {
	readonly '~standard': {
		readonly version: 1;
		readonly vendor: string;
		readonly validate: (value: unknown) => SchemaResult<Output> | Promise<SchemaResult<Output>>;
		readonly types?: { readonly input: Input; readonly output: Output } | undefined;
	};
};
type SchemaResult<Output> =
	| { readonly value: Output; readonly issues?: undefined }
	| { readonly issues: ReadonlyArray<{ readonly message: string }> };

/** A text is an error message. `false` gives the default message. */
type Verdict = string | boolean | null | undefined | void;

type Common<V, R> = {
	/** `false` makes the cell of this row read-only. */
	when?: (row: R) => boolean;
	/** It also gets the empty value, when the field accepts one. A schema can change the value. */
	validate?: ((value: V, row: R) => Verdict | Promise<Verdict>) | StandardSchema<unknown, V>;
	/** The value of a text. Throw an `Error` with the message for a text that is not valid. */
	parse?: (text: string, row: R) => V;
	/** The text of a value, at the start of an edit. */
	format?: (value: V) => string;
	required?: boolean;
	/** The value of an empty editor, for a field that accepts `null` or `undefined`. */
	empty?: Extract<V, null | undefined>;
};

type Choices<P> = readonly (P | { value: P; label: string })[];
/** The values of a select. `search` gives a list with a search field. */
type Listed<P> = { options?: Choices<P>; search?: boolean };
type Bounds<T> = { min?: T; max?: T };
type NoBounds = { min?: never; max?: never };

/** A type with a few known values needs a list of them, or a function that reads a text. */
type Closed<V, P, R> = Common<V, R> &
	NoBounds & { type?: never } & (
		| { options: Choices<P>; search?: boolean }
		| { parse: (text: string, row: R) => V; options?: never }
	);

/** A field with a list of values takes several of the options. */
type Several<V, I, R> = Common<V, R> &
	NoBounds & { type?: never } & (
		| { multiple: true; options: Choices<I>; search?: boolean }
		| { parse: (text: string, row: R) => V; multiple?: never; options?: never }
	);

type ByType<V, P, R> = [P] extends [never]
	? never
	: [P] extends [readonly (infer I)[]]
		? Several<V, I, R>
		: [P] extends [boolean]
			? Common<V, R> & NoBounds & { type?: 'boolean' } & Listed<P>
			: [P] extends [number]
				? number extends P
					? Common<V, R> & Bounds<number> & { type?: 'number' } & Listed<P>
					: Closed<V, P, R>
				: [P] extends [bigint]
					? Common<V, R> & Bounds<bigint> & { type?: 'bigint' } & Listed<P>
					: [P] extends [Date]
						? Common<V, R> & Bounds<Date> & { type?: 'date' } & Listed<P>
						: [P] extends [string]
							? string extends P
								? | (Common<V, R> & NoBounds & { type?: 'text' } & Listed<P>)
									| (Common<V, R> & Bounds<IsoDate> & { type: 'date'; options?: never })
								: [P] extends [IsoDate]
									? Common<V, R> & Bounds<IsoDate> & { type: 'date'; options?: never }
									: Closed<V, P, R>
							: Closed<V, P, R>;

/** `true` alone is correct only for a type whose editor can give each of its values. */
type Plain<P> = [P] extends [never]
	? never
	: [P] extends [boolean | bigint | Date]
		? true
		: [P] extends [number]
			? number extends P
				? true
				: never
			: [P] extends [string]
				? string extends P
					? true
					: never
				: never;

/** The `edit` option of the column of field `K`. The type of the field sets what it accepts. */
export type EditOption<T, K extends Field<T> = Field<T>> =
	false | Plain<NonNullable<Value<T, K>>> | ByType<Value<T, K>, NonNullable<Value<T, K>>, T>;

export type EditColumns<T> = { [K in Field<T>]?: EditOption<T, K> };

/** The changes of one row. */
export type Edit<T> = { row: T; key: Key; changes: Partial<T> };

export type EditRequest<T> = {
	/** `false` when a newer change of the cell exists. Then do not write the answer of this request. */
	isLatest(key: Key, field: Field<T>): boolean;
};

export type EditMessages = {
	required: string;
	invalid: string;
	number: string;
	integer: string;
	boolean: string;
	date: string;
	option: string;
	min: (min: string) => string;
	max: (max: string) => string;
	gone: string;
};

const MESSAGES: EditMessages = {
	required: 'A value is necessary',
	invalid: 'The value is not valid',
	number: 'Not a number',
	integer: 'Not a whole number',
	boolean: 'Not true or false',
	date: 'Not a date',
	option: 'Not one of the options',
	min: (min) => `The smallest value is ${min}`,
	max: (max) => `The largest value is ${max}`,
	gone: 'The row is not in the list'
};

type KeyOption<T> = [T] extends [{ id: Key }]
	? { /** The default is `row.id`. */ key?: (row: T) => Key }
	: { key: (row: T) => Key };

export type EditorOptions<T> = KeyOption<T> & {
	columns: EditColumns<T>;
	/** A promise shows the new values as pending. A rejection takes them back. */
	onEdit: (edits: Edit<T>[], request: EditRequest<T>) => unknown;
	onReject?: (error: unknown, edits: Edit<T>[]) => void;
	/** The draft, a pending value or the history changed. */
	onChange?: () => void;
	locale?: string;
	/** `'utc'` reads and writes a `Date` as UTC. The default is the local time. */
	timeZone?: 'local' | 'utc';
	messages?: Partial<EditMessages>;
	/** The largest number of steps of undo. The default is 100. */
	historyLimit?: number;
	/** Gets the message about a column that cannot show an editor. */
	warn?: (message: string) => void;
};

export type EditKind = 'text' | 'number' | 'bigint' | 'boolean' | 'date' | 'options' | 'custom';

/** A cell of the view: a row by its position in the items, and a field. */
export type CellValueOf<T> = {
	[K in Field<T>]: { index: number; field: K; value: Value<T, K> };
}[Field<T>];

/** The rows and the columns that the user sees. */
export type EditView<T> = {
	/** The position in the items of each row. -1 is a row without data, such as a group. */
	rows?: ArrayLike<number>;
	/** A column without a field is read-only. */
	columns: readonly (
		Field<T> | { field?: Field<T>; header?: string; value?: unknown; format?: unknown }
	)[];
};

export type FillDirection = 'down' | 'up' | 'right' | 'left';

export type SaveResult<T> = {
	edits: Edit<T>[];
	/** `false` when `onEdit` rejected the change. */
	saved: Promise<boolean>;
};
export type BatchResult<T> = SaveResult<T> & {
	skipped: { index: number; field: Field<T>; reason: 'readonly' | 'invalid'; message?: string }[];
};
export type CommitResult<T> =
	({ ok: true } & SaveResult<T>) | { ok: false; error: string | undefined };

export type Draft<T, K extends Field<T> = Field<T>> = {
	readonly index: number;
	readonly field: K;
	readonly row: T;
	/** The editor that agrees with the values of the column. */
	readonly kind: EditKind;
	readonly options: readonly { value: NonNullable<Value<T, K>>; label: string }[] | undefined;
	/** The text of a text editor. */
	readonly text: string;
	/** The value of the draft, or the value before the edit while the text is not valid. */
	readonly value: Value<T, K>;
	readonly error: string | undefined;
	/** A check that waits for a promise. */
	readonly validating: boolean;
	input(text: string): void;
	set(value: Value<T, K>): void;
	/** Checks the value and saves it. With `ok: false` the draft stays open. */
	commit(): Promise<CommitResult<T>>;
	cancel(): void;
};

/** `V` has the computed fields, which a view can hold and the editor cannot change. */
export type Editor<T, V = T> = {
	/** Gives the new list after each change of the items. */
	setItems(items: readonly T[]): void;
	/**
	 * Adds a change that is already done to the steps of undo, such as a change of a formula. The changes
	 * of `group` are one step.
	 */
	record(patch: Patch): void;
	group<R>(changes: () => R): R;
	/** Why a text is not a value for a cell, without a change. `undefined` for a correct one. */
	test(index: number, field: Field<T>, text: string): Promise<string | undefined>;
	canEdit(index: number, field: Field<T>): boolean;
	/** Opens the draft of one cell, and closes each other draft. `undefined` for a read-only cell. */
	begin<K extends Field<T>>(index: number, field: K): Draft<T, K> | undefined;
	readonly draft: Draft<T> | undefined;
	/** The value to show: the pending one, or the value of the item. */
	value<K extends Field<T>>(index: number, field: K): Value<T, K>;
	isPending(key: Key, field: Field<T>): boolean;
	/** The error of the last save of the cell that failed. */
	error(key: Key, field: Field<T>): unknown;
	/** Writes typed values, for example the values of a fill series. */
	write(cells: readonly CellValueOf<T>[]): Promise<BatchResult<T>>;
	/**
	 * Writes the cells of `parseTsv` at the top left corner of `area`. A larger area that holds the block a
	 * whole number of times gets copies of it.
	 */
	paste(
		view: EditView<V>,
		cells: readonly (readonly string[])[],
		area: Area
	): Promise<BatchResult<T>>;
	/** Copies the first line of the area in the direction to the other lines. */
	fill(view: EditView<V>, area: Area, direction: FillDirection): Promise<BatchResult<T>>;
	/** Empties each cell of the areas. */
	clear(view: EditView<V>, ...areas: Area[]): Promise<BatchResult<T>>;
	/** `undefined` when there is no step. The change goes through `onEdit`. */
	undo(): SaveResult<T> | undefined;
	redo(): SaveResult<T> | undefined;
	readonly canUndo: boolean;
	readonly canRedo: boolean;
};

/** The options of a column, as the code reads them. */
type Config = {
	type?: EditKind;
	when?: (row: unknown) => boolean;
	validate?: unknown;
	parse?: (text: string, row: unknown) => unknown;
	format?: (value: unknown) => string;
	required?: boolean;
	empty?: unknown;
	min?: unknown;
	max?: unknown;
	options?: readonly unknown[];
	multiple?: boolean;
};

type Choice = { value: unknown; label: string };
type Column = { config: Config; kind: EditKind; values: EditKind; options?: Choice[] };

type Checked = { error: string } | { error?: undefined; value: unknown };

const isThenable = (v: unknown): v is PromiseLike<unknown> =>
	typeof (v as { then?: unknown } | null)?.then === 'function';
const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));
const same = (a: unknown, b: unknown): boolean =>
	Object.is(a, b) ||
	(a instanceof Date && b instanceof Date && a.getTime() === b.getTime()) ||
	(Array.isArray(a) &&
		Array.isArray(b) &&
		a.length === b.length &&
		a.every((value, k) => same(value, b[k])));

function kindOf(v: unknown): EditKind {
	if (typeof v === 'string') return 'text';
	if (typeof v === 'number' || typeof v === 'bigint' || typeof v === 'boolean')
		return typeof v as EditKind;
	return v instanceof Date ? 'date' : 'custom';
}

/** Reads and writes numbers and dates as the locale does. The import of files also uses it. */
export function localeFormats(locale: string | undefined) {
	const parts = new Intl.NumberFormat(locale).formatToParts(-1234567.5);
	const decimal = parts.find((p) => p.type === 'decimal')?.value ?? '.';
	const group = parts.find((p) => p.type === 'group')?.value ?? '';
	const integers = parts.filter((p) => p.type === 'integer').map((p) => p.value.length);
	const digit = new Intl.NumberFormat(locale);
	const digits = Array.from({ length: 10 }, (_, i) => digit.format(i));
	const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	const g = /^\s$/u.test(group) ? '\\s' : escape(group);
	// Some locales put two digits in each group above the thousands.
	const grouped = !group
		? '\\d+'
		: integers.length > 2 && integers[1] === 2
			? `\\d{1,2}(?:${g}\\d{2})*${g}\\d{3}|\\d+`
			: `\\d{1,3}(?:${g}\\d{3})+|\\d+`;
	const d = escape(decimal);
	const pattern = new RegExp(`^([+-])?(${grouped})?(?:${d}(\\d*))?([eE][+-]?\\d+)?$`);
	const order = new Intl.DateTimeFormat(locale, { calendar: 'gregory' })
		.formatToParts(new Date(2001, 10, 22))
		.map((p) => p.type)
		.filter((t) => t === 'day' || t === 'month' || t === 'year') as ('day' | 'month' | 'year')[];

	const ascii = (text: string) => {
		let out = text.replace(/[\u200e\u200f\u061c]/g, '').replaceAll('\u2212', '-');
		if (digits[0] !== '0') for (let i = 0; i < 10; i++) out = out.replaceAll(digits[i], String(i));
		return out.trim();
	};
	return {
		/** The parts of a number with a point as the decimal mark, or `undefined`. */
		number(text: string): { whole: string; fraction: string; power: string } | undefined {
			const found = pattern.exec(ascii(text));
			if (!found || !(found[2] || found[3])) return undefined;
			const sign = found[1] === '-' ? '-' : '';
			return {
				whole: sign + (found[2] ?? '0').replace(/\D/g, ''),
				fraction: found[3] ?? '',
				power: found[4] ?? ''
			};
		},
		numberText: (v: number) => String(v).replace('.', decimal),
		/** Year, month, day, hours, minutes, seconds and milliseconds, or `undefined`. */
		date(text: string): number[] | undefined {
			const s = ascii(text);
			let found =
				/^(\d{4})-(\d\d?)-(\d\d?)(?:[T ](\d\d?):(\d\d)(?::(\d\d)(?:\.(\d{1,3}))?)?)?$/.exec(s);
			let y: number, m: number, day: number;
			if (found) {
				[y, m, day] = [Number(found[1]), Number(found[2]), Number(found[3])];
			} else {
				found = /^(\d{1,4})[./ -](\d{1,2})[./ -](\d{1,4})(?: (\d\d?):(\d\d)(?::(\d\d))?)?$/.exec(s);
				if (!found) return undefined;
				const given = { day: '', month: '', year: '' };
				for (let i = 0; i < 3; i++) given[order[i]] = found[i + 1];
				if (given.year.length !== 4 || given.day.length > 2 || given.month.length > 2)
					return undefined;
				[y, m, day] = [Number(given.year), Number(given.month), Number(given.day)];
			}
			const time = [4, 5, 6].map((i) => Number(found[i] ?? 0));
			const ms = Number((found[7] ?? '').padEnd(3, '0'));
			const check = new Date(Date.UTC(y, m - 1, day));
			if (check.getUTCMonth() !== m - 1 || check.getUTCDate() !== day) return undefined;
			if (time[0] > 23 || time[1] > 59 || time[2] > 59) return undefined;
			const result = [y, m, day];
			if (found[4] !== undefined) result.push(...time, ms);
			return result;
		}
	};
}

type CellRecord = {
	key: Key;
	/** The position of the row at the time of the change. */
	index: number;
	field: string;
	before: unknown;
	after: unknown;
	/** The change that this one replaced while its save was open. */
	basis?: CellRecord;
	failed?: boolean;
};

/** Makes the edit logic of one grid. */
export function createEditor<
	T,
	const C extends readonly ComputedColumn<NoInfer<T>>[] = readonly []
>(
	items: readonly T[],
	options: EditorOptions<NoInfer<T>> & {
		/** Only the types use it: a view can have these columns. */
		computed?: C;
	}
): Editor<T, WithComputed<T, C>> {
	const {
		columns,
		onEdit,
		onReject,
		onChange,
		locale,
		timeZone,
		historyLimit,
		warn = (message: string) => console.warn(message)
	} = options;
	const utc = timeZone === 'utc';
	const messages: EditMessages = { ...MESSAGES, ...options.messages };
	const keyOf = (options as { key?: (row: T) => Key }).key ?? ((row: T) => read(row, 'id') as Key);
	const formats = localeFormats(locale);

	let list = items;
	let positions: Map<Key, number> | undefined;
	// What the values of each column showed. It stays when the values change later: a column whose values
	// are all empty now has the same type.
	const kinds = new Map<string, EditKind>();
	const blanks = new Map<string, null | undefined>();
	/** The columns that the current list did not give an empty value. */
	const full = new Set<string>();
	const warned = new Set<string>();
	/** Keeps that a column had `null` or `undefined`. A column with `null` keeps `null`. */
	const sawBlank = (field: string, value: unknown) => {
		if ((value === null || value === undefined) && blanks.get(field) !== null)
			blanks.set(field, value);
	};

	const indexOfKey = (key: Key, hint: number): number => {
		if (hint >= 0 && hint < list.length && keyOf(list[hint]) === key) return hint;
		let found = positions?.get(key);
		// The application can change the list in place.
		if (found === undefined || found >= list.length || keyOf(list[found]) !== key) {
			positions = new Map();
			for (let i = 0; i < list.length; i++) positions.set(keyOf(list[i]), i);
			found = positions.get(key);
		}
		return found ?? -1;
	};

	const valuesKind = (field: string): EditKind | undefined => {
		let kind = kinds.get(field);
		for (let i = 0; !kind && i < list.length; i++) {
			const v = read(list[i], field);
			if (v !== null && v !== undefined) kinds.set(field, (kind = kindOf(v)));
		}
		return kind;
	};

	/** Looks for `null` or `undefined` in a column: then an empty editor can give it. */
	const findBlank = (field: string) => {
		if (blanks.has(field) || full.has(field)) return;
		for (let i = 0; i < list.length && blanks.get(field) !== null; i++)
			sawBlank(field, read(list[i], field));
		if (!blanks.has(field)) full.add(field);
	};

	const column = (field: string): Column | undefined => {
		const given = (columns as Record<string, unknown>)[field];
		if (!given) return undefined;
		const config = (given === true ? {} : given) as Config;
		const choices = config.options?.map((o): Choice => {
			const full = typeof o === 'object' && o !== null && 'label' in o && 'value' in o;
			return full ? (o as Choice) : { value: o, label: String(o) };
		});
		const values = config.type ?? (choices ? kindOf(choices[0]?.value) : valuesKind(field));
		const kind = choices ? 'options' : config.parse ? 'custom' : values;
		if (!kind || (kind === 'custom' && !config.parse)) {
			if (!warned.has(field)) {
				warned.add(field);
				warn(
					`The column "${field}" cannot show an editor: it has no value to tell its type. Set edit.type.`
				);
			}
			return undefined;
		}
		return { config, kind, values: values ?? 'custom', options: choices };
	};

	const editable = (
		index: number,
		field: string,
		known?: Map<string, Column | undefined>
	): Column | undefined => {
		if (index < 0 || index >= list.length) return undefined;
		let found = known?.get(field);
		if (!found && !known?.has(field)) {
			found = column(field);
			known?.set(field, found);
		}
		if (!found || (found.config.when && !found.config.when(list[index]))) return undefined;
		return found;
	};

	/** The saves that wait for their answer. */
	let unsettled = 0;
	// Pending values, newest last.
	type Entry = { version: number; value: unknown };
	const pending = new Map<string, Entry[]>();
	const latest = new Map<string, number>();
	const errors = new Map<string, unknown>();
	/** The order of the writes of each cell, so that a slow check does not write an old value. */
	const intents = new Map<string, number>();
	let version = 0;
	const cellId = (key: Key, field: string) => `${typeof key}:${key}\u0000${field}`;

	const shown = (index: number, field: string): unknown => {
		if (pending.size) {
			const entries = pending.get(cellId(keyOf(list[index]), field));
			if (entries) return entries[entries.length - 1].value;
		}
		return read(list[index], field);
	};

	/** The value of an empty editor, or `false` when the column has none. */
	const emptyOf = (field: string, { config, values }: Column): { value: unknown } | false => {
		if (config.required) return false;
		if ('empty' in config) return { value: config.empty };
		if (values === 'text') return { value: '' };
		findBlank(field);
		return blanks.has(field) ? { value: blanks.get(field) } : false;
	};

	const toDate = (p: number[], old: unknown): Date => {
		const time =
			p.length > 3
				? p.slice(3)
				: old instanceof Date && !Number.isNaN(old.getTime())
					? utc
						? [
								old.getUTCHours(),
								old.getUTCMinutes(),
								old.getUTCSeconds(),
								old.getUTCMilliseconds()
							]
						: [old.getHours(), old.getMinutes(), old.getSeconds(), old.getMilliseconds()]
					: [0, 0, 0, 0];
		const [h, m, s, ms] = time;
		const date = new Date(0);
		if (utc) {
			date.setUTCFullYear(p[0], p[1] - 1, p[2]);
			date.setUTCHours(h, m, s, ms);
		} else {
			date.setFullYear(p[0], p[1] - 1, p[2]);
			date.setHours(h, m, s, ms);
		}
		return date;
	};

	const two = (n: number) => String(n).padStart(2, '0');
	const isoDate = (y: number, m: number, d: number) =>
		`${String(y).padStart(4, '0')}-${two(m)}-${two(d)}`;

	const textOf = (value: unknown, { config, options: choices }: Column): string => {
		if (config.format) return config.format(value as never);
		if (value === null || value === undefined) return '';
		if (config.multiple && Array.isArray(value))
			return value
				.map((one) => choices?.find((c) => same(c.value, one))?.label ?? String(one))
				.join(', ');
		const choice = choices?.find((c) => same(c.value, value));
		if (choice) return choice.label;
		if (typeof value === 'number') return formats.numberText(value);
		if (value instanceof Date) {
			if (Number.isNaN(value.getTime())) return '';
			const [y, m, d, h, min, s] = utc
				? [
						value.getUTCFullYear(),
						value.getUTCMonth() + 1,
						value.getUTCDate(),
						value.getUTCHours(),
						value.getUTCMinutes(),
						value.getUTCSeconds()
					]
				: [
						value.getFullYear(),
						value.getMonth() + 1,
						value.getDate(),
						value.getHours(),
						value.getMinutes(),
						value.getSeconds()
					];
			const day = isoDate(y, m, d);
			return h || min || s ? `${day} ${two(h)}:${two(min)}${s ? `:${two(s)}` : ''}` : day;
		}
		return String(value);
	};

	/** The value of a text, without the checks of the column. */
	const parseText = (field: string, col: Column, text: string, index: number): Checked => {
		const { config, kind } = col;
		const blank = (kind === 'text' ? text : text.trim()) === '';
		if (kind === 'options' && config.multiple) {
			const found: unknown[] = [];
			for (const part of text.split(',')) {
				const one = part.trim().toLowerCase();
				if (!one) continue;
				const choice = col.options!.find(
					(c) => c.label.toLowerCase() === one || String(c.value).toLowerCase() === one
				);
				if (!choice) return { error: messages.option };
				found.push(choice.value);
			}
			return { value: found };
		}
		if (kind === 'options') {
			const choices = col.options!;
			const wanted = text.trim().toLowerCase();
			const found =
				choices.find((c) => c.label === text || String(c.value) === text) ??
				choices.find((c) => c.label.toLowerCase() === wanted);
			if (found) return { value: found.value };
		}
		if (blank) {
			// A cell with no value stays as it is: `null` does not become an empty text.
			const old = read(list[index], field);
			if (old === null || old === undefined) return { value: old };
			const empty = emptyOf(field, col);
			return empty ? { value: empty.value } : { error: messages.required };
		}
		if (config.parse) {
			try {
				return { value: config.parse(text, list[index]) };
			} catch (e) {
				return { error: messageOf(e) };
			}
		}
		if (kind === 'options') return { error: messages.option };
		if (kind === 'number') {
			const n = formats.number(text);
			const v = n ? Number(`${n.whole}.${n.fraction || '0'}${n.power}`) : NaN;
			return Number.isFinite(v) ? { value: v } : { error: messages.number };
		}
		if (kind === 'bigint') {
			const n = formats.number(text);
			return n && !n.power && !/[1-9]/.test(n.fraction)
				? { value: BigInt(n.whole) }
				: { error: messages.integer };
		}
		if (kind === 'boolean') {
			const word = text.trim().toLowerCase();
			if (word === 'true' || word === '1' || word === 'yes') return { value: true };
			if (word === 'false' || word === '0' || word === 'no') return { value: false };
			return { error: messages.boolean };
		}
		if (kind === 'date') {
			// A field of text keeps an ISO date with its time zone as it is.
			const old = read(list[index], field);
			const textField = valuesKind(field) !== 'date' || typeof old === 'string';
			if (textField && isIsoDate(text.trim()) && formats.date(text.trim().slice(0, 10)))
				return { value: text.trim() };
			if (!textField && /(Z|[+-]\d\d:?\d\d)$/.test(text.trim()) && isIsoDate(text.trim())) {
				const instant = new Date(text.trim());
				return Number.isNaN(instant.getTime()) ? { error: messages.date } : { value: instant };
			}
			const p = formats.date(text);
			if (!p) return { error: messages.date };
			if (!textField) return { value: toDate(p, old) };
			const day = isoDate(p[0], p[1], p[2]);
			return { value: p.length > 3 ? `${day}T${two(p[3])}:${two(p[4])}:${two(p[5])}` : day };
		}
		return { value: text };
	};

	/** The checks of a value: the limits of the column, and then `validate`. */
	const check = (col: Column, value: unknown, index: number): Checked | Promise<Checked> => {
		const { config } = col;
		if (config.required && (isBlank(value) || (config.multiple && !(value as unknown[]).length)))
			return { error: messages.required };
		if (!isBlank(value)) {
			if (col.kind === 'number' && !Number.isFinite(value)) return { error: messages.number };
			const { min, max } = config;
			const rank = (v: unknown) => (v instanceof Date ? v.getTime() : (v as number | string));
			const day = typeof value === 'string';
			const of = (v: unknown) => (day ? (v as string).slice(0, 10) : rank(v));
			if (min !== undefined && of(value) < of(min))
				return { error: messages.min(textOf(min, col)) };
			if (max !== undefined && of(value) > of(max))
				return { error: messages.max(textOf(max, col)) };
		}
		const validate = config.validate as
			StandardSchema | ((value: unknown, row: unknown) => Verdict | Promise<Verdict>) | undefined;
		if (!validate) return { value };
		const failed = (e: unknown): Checked => ({ error: messageOf(e) });
		try {
			if ('~standard' in validate) {
				const read = (r: SchemaResult<unknown>): Checked =>
					r.issues ? { error: r.issues[0]?.message ?? messages.invalid } : { value: r.value };
				const result = validate['~standard'].validate(value);
				return isThenable(result) ? Promise.resolve(result).then(read, failed) : read(result);
			}
			const read = (v: unknown): Checked =>
				typeof v === 'string' && v
					? { error: v }
					: v === false
						? { error: messages.invalid }
						: { value };
			const result = validate(value, list[index]);
			return isThenable(result) ? Promise.resolve(result).then(read, failed) : read(result);
		} catch (e) {
			return failed(e);
		}
	};

	const history = createHistory({ limit: historyLimit, onChange });

	/** Gives the values of the cells to `onEdit`. */
	const send = (
		cells: readonly { key: Key; index: number; field: string; value: unknown }[],
		failed: (error: unknown) => void
	): SaveResult<T> => {
		const rows = new Map<Key, Edit<T>>();
		const taken: { key: Key; field: string; value: unknown }[] = [];
		for (const cell of cells) {
			const index = indexOfKey(cell.key, cell.index);
			if (index < 0) continue;
			let edit = rows.get(cell.key);
			if (!edit) rows.set(cell.key, (edit = { row: list[index], key: cell.key, changes: {} }));
			(edit.changes as Record<string, unknown>)[cell.field] = cell.value;
			taken.push(cell);
		}
		const edits = [...rows.values()];
		if (!edits.length) return { edits, saved: Promise.resolve(true) };
		// A string and two map entries for each cell cost too much for a large change that nothing waits
		// for. They are made at once when an older save is open, and on the first need if not.
		let sent: { id: string; version: number; value: unknown }[] | undefined;
		let own: Map<string, number> | undefined;
		const register = () => {
			if (sent) return sent;
			sent = taken.map((cell) => {
				const id = cellId(cell.key, cell.field);
				latest.set(id, ++version);
				errors.delete(id);
				return { id, version, value: cell.value };
			});
			own = new Map(sent.map((s) => [s.id, s.version]));
			return sent;
		};
		if (unsettled || errors.size) register();
		const request: EditRequest<T> = {
			isLatest: (key, field) => {
				register();
				const id = cellId(key, field);
				return own!.get(id) === latest.get(id);
			}
		};
		let result: unknown;
		try {
			result = onEdit(edits, request);
		} catch (error) {
			result = Promise.reject(error);
		}
		if (!isThenable(result)) {
			// The application applied the change: an older save of the cell has no more effect.
			if (pending.size) for (const s of register()) pending.delete(s.id);
			onChange?.();
			return { edits, saved: Promise.resolve(true) };
		}
		const mine = register();
		unsettled++;
		for (const s of mine) {
			let entries = pending.get(s.id);
			if (!entries) pending.set(s.id, (entries = []));
			entries.push({ version: s.version, value: s.value });
		}
		onChange?.();
		const settle = (ok: boolean) => {
			unsettled--;
			for (const s of mine) {
				const entries = pending.get(s.id);
				if (!entries) continue;
				const at = entries.findIndex((e) => e.version === s.version);
				if (at < 0) continue;
				// The newest answer closes the older requests. An older one removes only itself.
				if (ok && at === entries.length - 1) entries.length = 0;
				else entries.splice(at, 1);
				if (!entries.length) pending.delete(s.id);
			}
		};
		const saved = Promise.resolve(result).then(
			() => {
				settle(true);
				onChange?.();
				return true;
			},
			(error: unknown) => {
				settle(false);
				for (const s of mine) if (latest.get(s.id) === s.version) errors.set(s.id, error);
				failed(error);
				onReject?.(error, edits);
				onChange?.();
				return false;
			}
		);
		return { edits, saved };
	};

	/** The value before a change, without the changes that failed. */
	const before = (record: CellRecord): unknown => {
		let at = record;
		while (at.basis?.failed) at = at.basis;
		return at.before;
	};
	// The last change of each cell that still waits for its answer.
	const open = new Map<string, CellRecord>();

	/** Saves new values and records one step of undo. */
	const save = (
		cells: readonly { key: Key; index: number; field: string; value: unknown }[]
	): SaveResult<T> => {
		const records: CellRecord[] = [];
		for (const { key, index, field, value } of cells) {
			const old = shown(index, field);
			sawBlank(field, old);
			if (same(old, value)) continue;
			const waits = pending.size ? cellId(key, field) : undefined;
			const basis = waits && pending.has(waits) ? open.get(waits) : undefined;
			records.push({ key, index, field, before: old, after: value, basis });
		}
		if (!records.length) return { edits: [], saved: Promise.resolve(true) };
		// Each save of this step has a number: only the last one can move the step.
		let turn = 0;
		const run = (direction: 'commit' | 'undo' | 'redo') => {
			const mine = ++turn;
			return send(
				records.map((r) => ({
					key: r.key,
					index: r.index,
					field: r.field,
					value: direction === 'undo' ? before(r) : r.after
				})),
				() => {
					if (direction === 'commit') for (const r of records) r.failed = true;
					if (mine !== turn) return;
					history.move(
						patch,
						direction === 'commit' ? 'none' : direction === 'undo' ? 'done' : 'undone'
					);
				}
			);
		};
		const patch: Patch = {
			redo: () => void (last = run('redo')),
			undo: () => void (last = run('undo'))
		};
		const result = run('commit');
		// A later change needs the record of a cell only while its save waits.
		if (pending.size) for (const r of records) open.set(cellId(r.key, r.field), r);
		history.push(patch);
		return result;
	};
	/** The result of the last undo or redo. */
	let last: SaveResult<T> | undefined;
	const step = (direction: 'undo' | 'redo') => {
		last = undefined;
		// A step of `record` alone saves nothing: the result tells that there was a step.
		return history[direction]() ? (last ?? { edits: [], saved: Promise.resolve(true) }) : undefined;
	};

	type Write = { index: number; field: string; value?: unknown; text?: string };

	/** The batches that wait for their checks. */
	let slow = 0;

	/** Checks and saves many cells as one step. It runs at once when no check needs a promise. */
	const batch = async (writes: readonly Write[]): Promise<BatchResult<T>> => {
		const skipped: BatchResult<T>['skipped'] = [];
		const skip = (w: Write, reason: 'readonly' | 'invalid', message?: string) =>
			skipped.push({ index: w.index, field: w.field as Field<T>, reason, message });
		const checked: { write: Write; key: Key; result: Checked }[] = [];
		const waiting: Promise<void>[] = [];
		const turn = ++version;
		const known = new Map<string, Column | undefined>();
		for (const write of writes) {
			const col = editable(write.index, write.field, known);
			if (!col) {
				skip(write, 'readonly');
				continue;
			}
			const key = keyOf(list[write.index]);
			// Only a batch that waits can see a newer write of a cell.
			if (slow) intents.set(cellId(key, write.field), turn);
			const parsed: Checked =
				write.text === undefined
					? { value: write.value }
					: parseText(write.field, col, write.text, write.index);
			const entry = { write, key, result: parsed };
			checked.push(entry);
			if (parsed.error !== undefined) continue;
			const result = check(col, parsed.value, write.index);
			if (isThenable(result)) waiting.push(result.then((r) => void (entry.result = r)));
			else entry.result = result;
		}
		const waited = waiting.length > 0;
		if (waited) {
			for (const { write, key } of checked) intents.set(cellId(key, write.field), turn);
			slow++;
			await Promise.all(waiting);
			slow--;
		}
		const accepted: { key: Key; index: number; field: string; value: unknown }[] = [];
		for (const { write, key, result } of checked) {
			// A newer write of the cell started while this one waited.
			if (waited && intents.get(cellId(key, write.field)) !== turn) continue;
			if (result.error !== undefined) {
				skip(write, 'invalid', result.error);
				continue;
			}
			const index = indexOfKey(key, write.index);
			if (index < 0) skip(write, 'invalid', messages.gone);
			else accepted.push({ key, index, field: write.field, value: result.value });
		}
		// Only a check that waits needs the order of the writes.
		if (!slow) intents.clear();
		return { ...save(accepted), skipped };
	};

	let current: (Draft<T> & { close(): void }) | undefined;

	const begin = <K extends Field<T>>(index: number, field: K): Draft<T, K> | undefined => {
		const col = editable(index, field);
		if (!col) return undefined;
		current?.close();
		const row = list[index];
		const key = keyOf(row);
		errors.delete(cellId(key, field));
		const start = shown(index, field);
		sawBlank(field, start);
		let value = start;
		let text = textOf(start, col);
		let typed = false;
		let error: string | undefined;
		let validating = false;
		let closed = false;
		/** Changes with each input, so that a slow check does not judge an old value. */
		let edits = 0;
		let committing: Promise<CommitResult<T>> | undefined;
		const changed = () => {
			edits++;
			error = undefined;
			validating = false;
			committing = undefined;
		};

		const commit = (): Promise<CommitResult<T>> => {
			if (committing) return committing;
			const fail = (message: string | undefined): CommitResult<T> => {
				error = message;
				onChange?.();
				return { ok: false, error: message };
			};
			if (closed) return Promise.resolve({ ok: false, error: undefined });
			const now = indexOfKey(key, index);
			if (now < 0) return Promise.resolve(fail(messages.gone));
			const parsed: Checked = typed ? parseText(field, col, text, now) : { value };
			if (parsed.error !== undefined) return Promise.resolve(fail(parsed.error));
			const finish = (result: Checked): CommitResult<T> => {
				validating = false;
				if (result.error !== undefined) return fail(result.error);
				value = result.value;
				const at = indexOfKey(key, index);
				if (at < 0) return fail(messages.gone);
				draft.close();
				intents.set(cellId(key, field), ++version);
				const saved = save([{ key, index: at, field, value: result.value }]);
				return { ok: true, ...saved };
			};
			// An editor that opens and closes without a change saves nothing, and checks nothing.
			if (!typed && same(value, start)) {
				draft.close();
				return Promise.resolve({ ok: true, edits: [], saved: Promise.resolve(true) });
			}
			const result = check(col, parsed.value, now);
			if (!isThenable(result)) return Promise.resolve(finish(result));
			const asked = edits;
			validating = true;
			onChange?.();
			committing = result.then((r) => {
				if (closed || asked !== edits) return { ok: false, error: undefined } as const;
				committing = undefined;
				return finish(r);
			});
			return committing;
		};

		const draft: Draft<T, K> & { close(): void } = {
			index,
			field,
			row,
			kind: col.kind,
			options: col.options as Draft<T, K>['options'],
			get text() {
				return text;
			},
			get value() {
				return value as Value<T, K>;
			},
			get error() {
				return error;
			},
			get validating() {
				return validating;
			},
			input(next) {
				if (closed) return;
				text = next;
				typed = next !== textOf(start, col);
				const parsed = typed ? parseText(field, col, next, index) : { value: start };
				value = parsed.error === undefined ? parsed.value : start;
				changed();
				onChange?.();
			},
			set(next) {
				if (closed) return;
				value = next;
				text = textOf(next, col);
				typed = false;
				changed();
				onChange?.();
			},
			commit,
			cancel() {
				if (closed) return;
				draft.close();
				onChange?.();
			},
			close() {
				closed = true;
				if (current === (draft as unknown)) current = undefined;
			}
		};
		current = draft as unknown as Draft<T> & { close(): void };
		onChange?.();
		return draft;
	};

	type View = EditView<WithComputed<T, C>>;
	const rowAt = (view: View, r: number) => (view.rows ? view.rows[r] : r);
	const fieldAt = (view: View, c: number): string | undefined => {
		const given = view.columns[c];
		return typeof given === 'string' ? given : (given as { field?: string } | undefined)?.field;
	};
	const rowCount = (view: View) => (view.rows ? view.rows.length : list.length);
	/** Calls `visit` for each cell of the area that has a row of data. */
	const cellsOf = (
		view: View,
		area: Area,
		visit: (index: number, field: string, r: number, c: number) => void
	) => {
		const bottom = Math.min(area.bottom, rowCount(view) - 1);
		const right = Math.min(area.right, view.columns.length - 1);
		for (let r = Math.max(area.top, 0); r <= bottom; r++) {
			const index = rowAt(view, r);
			if (index < 0) continue;
			for (let c = Math.max(area.left, 0); c <= right; c++) {
				const field = fieldAt(view, c);
				// A column without a field has nothing to write.
				visit(index, field ?? '', r, c);
			}
		}
	};

	return {
		setItems(next) {
			list = next;
			positions = undefined;
			full.clear();
		},
		canEdit: (index, field) => editable(index, field) !== undefined,
		begin,
		get draft() {
			return current;
		},
		value: <K extends Field<T>>(index: number, field: K) => shown(index, field) as Value<T, K>,
		isPending: (key, field) => pending.has(cellId(key, field)),
		error: (key, field) => errors.get(cellId(key, field)),
		write: (cells) => batch(cells),
		paste(view, cells, area) {
			const height = cells.length;
			let width = 0;
			for (const row of cells) width = Math.max(width, row.length);
			const writes: Write[] = [];
			if (height && width) {
				const rows = area.bottom - area.top + 1;
				const cols = area.right - area.left + 1;
				const tile = rows % height === 0 && cols % width === 0;
				const target = tile
					? area
					: {
							top: area.top,
							left: area.left,
							bottom: area.top + height - 1,
							right: area.left + width - 1
						};
				cellsOf(view, target, (index, field, r, c) => {
					const text = cells[(r - area.top) % height][(c - area.left) % width];
					if (text !== undefined) writes.push({ index, field, text });
				});
			}
			return batch(writes);
		},
		fill(view, area, direction) {
			const writes: Write[] = [];
			const vertical = direction === 'down' || direction === 'up';
			// The line that gives the values.
			let origin = { down: area.top, up: area.bottom, right: area.left, left: area.right }[
				direction
			];
			// A group row has no values: take the next row of data.
			if (vertical) {
				const forward = direction === 'down' ? 1 : -1;
				while (origin >= area.top && origin <= area.bottom && !(rowAt(view, origin) >= 0))
					origin += forward;
			}
			cellsOf(view, area, (index, field, r, c) => {
				if ((vertical ? r : c) === origin) return;
				const sourceRow = vertical ? rowAt(view, origin) : index;
				const sourceField = vertical ? field : fieldAt(view, origin);
				if (sourceRow === undefined || sourceRow < 0 || !sourceField) return;
				const value = shown(sourceRow, sourceField);
				if (sourceField === field) {
					writes.push({ index, field, value });
					return;
				}
				// Another column can have another type: the value goes through its text.
				const from = column(sourceField);
				const text = from ? textOf(value, from) : value == null ? '' : String(value);
				writes.push({ index, field, text });
			});
			return batch(writes);
		},
		clear(view, ...areas) {
			const writes: Write[] = [];
			const seen = new Set<string>();
			for (const area of areas)
				cellsOf(view, area, (index, field, r, c) => {
					const id = `${r}:${c}`;
					if (areas.length > 1 && seen.has(id)) return;
					seen.add(id);
					writes.push({ index, field, text: '' });
				});
			return batch(writes);
		},
		async test(index, field, text) {
			const col = editable(index, field, new Map());
			if (!col) return messages.invalid;
			const parsed = parseText(field, col, text, index);
			if (parsed.error !== undefined) return parsed.error;
			return (await check(col, parsed.value, index)).error;
		},
		record: (patch) => history.push(patch),
		group: (changes) => history.group(changes),
		undo: () => step('undo'),
		redo: () => step('redo'),
		get canUndo() {
			return history.canUndo;
		},
		get canRedo() {
			return history.canRedo;
		}
	};
}

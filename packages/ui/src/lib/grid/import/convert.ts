/**
 * The values of a file as the fields of rows: the guess of the columns, the conversion by locale and the
 * checks of the `edit` option of each column.
 */
import type { ColumnDef } from '../core.js';
import { localeFormats, type EditKind } from '../data/edit.js';
import { isIsoDate } from '../data/values.js';
import type { ReadValue } from '../data/xlsx-read.js';
import type { GridImportMessages } from './messages.js';

export type Choice = { value: unknown; label: string };
type Config = {
	type?: EditKind;
	options?: readonly unknown[];
	parse?: (text: string, row: unknown) => unknown;
	validate?: unknown;
	required?: boolean;
	empty?: unknown;
	min?: unknown;
	max?: unknown;
};

/** A field of the rows that the import can fill. */
export type Target = {
	key: string;
	header: string;
	def: ColumnDef<unknown>;
	required: boolean;
	/** `'isodate'` is a text with a date as `2024-03-09`. */
	kind: 'text' | 'number' | 'bigint' | 'boolean' | 'date' | 'isodate' | 'options' | 'custom';
	config: Config;
	choices?: Choice[];
	/** The column shows 0.5 as 50%. */
	percent: boolean;
	/** Other titles that a file can use for the field: `importNames` of the column. */
	names: readonly string[];
};

export type Converted = {
	/** The number of the line of the file, from 1. */
	line: number;
	record: Record<string, unknown>;
	/** The text of each cell, as the file has it. */
	texts: Record<string, string>;
	errors: Record<string, string>;
};

const blank = (v: unknown) => v === null || v === undefined || (typeof v === 'string' && !v.trim());

function kindOf(
	column: ColumnDef<unknown>,
	config: Config,
	sample: readonly unknown[]
): Target['kind'] {
	if (config.options) return 'options';
	if (config.parse) return 'custom';
	const values = sample.filter((v) => !blank(v));
	const first = values[0];
	const filter = typeof column.filter === 'object' ? column.filter.type : column.filter;
	const type = config.type ?? (typeof filter === 'string' && filter !== 'set' ? filter : undefined);
	if (first instanceof Date) return 'date';
	const iso = values.length > 0 && values.every((v) => typeof v === 'string' && isIsoDate(v));
	if (type === 'date') return typeof first === 'string' || iso ? 'isodate' : 'date';
	if (type === 'number' || type === 'bigint' || type === 'boolean') return type;
	if (type === 'text') return 'text';
	if (iso) return 'isodate';
	return typeof first === 'number' || typeof first === 'bigint' || typeof first === 'boolean'
		? (typeof first as 'number' | 'bigint' | 'boolean')
		: 'text';
}

/** The fields of the columns, with the types that the current rows and the `edit` options show. */
export function targetsOf(
	columns: readonly ColumnDef<unknown>[],
	required: readonly string[],
	sample: readonly unknown[]
): Target[] {
	const used = new Set<string>();
	return columns.flatMap((column): Target[] => {
		const key = column.accessorKey;
		if (!key || column.kind === 'selection' || used.has(key)) return [];
		used.add(key);
		const config = (typeof column.edit === 'object' ? column.edit : {}) as Config;
		const values = sample.map((row) => (row as Record<string, unknown>)[key]);
		const kind = kindOf(column, config, values);
		let percent = false;
		if (column.format && kind === 'number')
			try {
				const shown = column.format(0.5, sample[0]);
				percent = shown.includes('%') && shown.includes('50');
			} catch {
				// The format needs a row, and there is none.
			}
		return [
			{
				key,
				header: column.header ?? column.textValue ?? key,
				def: column,
				required: required.includes(key) || !!config.required,
				kind,
				config,
				choices: config.options?.map((o): Choice => {
					const full = typeof o === 'object' && o !== null && 'label' in o && 'value' in o;
					return full ? (o as Choice) : { value: o, label: String(o) };
				}),
				percent,
				names: column.importNames ?? []
			}
		];
	});
}

/** A title without case, accents and signs, to compare. */
const plain = (text: unknown) =>
	String(text ?? '')
		.normalize('NFD')
		.replace(/[^\p{L}\p{N}]/gu, '')
		.toLowerCase();

/** The column of the file for each field, or -1. Each column of the file goes to one field at most. */
export function guess(titles: readonly unknown[], targets: readonly Target[]): number[] {
	const names = Array.from(titles, plain);
	const used = new Set<number>();
	const out = targets.map(() => -1);
	const find = (test: (name: string, wanted: string) => boolean) => {
		targets.forEach((target, t) => {
			if (out[t] >= 0) return;
			const wanted = [target.header, target.key, ...target.names].map(plain).filter(Boolean);
			const at = names.findIndex(
				(name, c) => !used.has(c) && name && wanted.some((w) => test(name, w))
			);
			if (at < 0) return;
			out[t] = at;
			used.add(at);
		});
	};
	find((name, wanted) => name === wanted);
	find(
		(name, wanted) =>
			Math.min(name.length, wanted.length) > 2 && (name.includes(wanted) || wanted.includes(name))
	);
	return out;
}

/** The columns of the file with a title or a value. `start` is the first line of values. */
export function filled(rows: readonly ReadValue[][], start: number): number[] {
	const found: true[] = [];
	for (let i = Math.max(0, start - 1); i < rows.length; i++)
		rows[i].forEach((value, c) => {
			if (!found[c] && !blank(value)) found[c] = true;
		});
	// `flatMap` leaves out the columns without a mark.
	return found.flatMap((_, c) => [c]);
}

/**
 * A field and a column that the titles did not join: only when one of each remains, and most of the values
 * of the column are of the type of the field. It is a guess, so the user must check it.
 */
export function guessByValues(
	rows: readonly ReadValue[][],
	start: number,
	targets: readonly Target[],
	mapping: readonly number[],
	options: Pick<ConvertOptions, 'locale' | 'timeZone' | 'words'>
): [target: number, column: number] | undefined {
	const fields = targets.flatMap((_, t) => (mapping[t] >= 0 ? [] : [t]));
	const columns = filled(rows, start).filter((c) => !mapping.includes(c));
	if (fields.length !== 1 || columns.length !== 1) return undefined;
	const [t] = fields,
		[c] = columns;
	const { read } = converter(options);
	const fits = (value: ReadValue) => {
		const target = targets[t];
		if (target.kind !== 'text') return read(value, target, {}).error === undefined;
		// Any value can be a text. A column of numbers, dates or yes and no is not one of texts.
		return (['number', 'date', 'boolean'] as const).every(
			(kind) => read(value, { ...target, kind }, {}).error !== undefined
		);
	};
	let seen = 0;
	let right = 0;
	for (let i = start; i < rows.length && seen < 100; i++) {
		const value = rows[i][c];
		if (blank(value)) continue;
		seen++;
		if (fits(value as ReadValue)) right++;
	}
	return right * 2 > seen ? [t, c] : undefined;
}

/** The line with the titles, from 0, or -1 when the file has none. */
export function titleLine(rows: readonly ReadValue[][], targets: readonly Target[]): number {
	let best = -1;
	let score = 0;
	for (let i = 0; i < Math.min(5, rows.length); i++) {
		const found = guess(rows[i] ?? [], targets).filter((c) => c >= 0).length;
		if (found > score) [best, score] = [i, found];
	}
	if (best >= 0) return best;
	// Without a known name, a first line of texts without digits is a line of titles.
	const first = rows[0] ?? [];
	return first.every((v) => typeof v === 'string' && !/\d/.test(v)) && rows.length > 1 ? 0 : -1;
}

export type ConvertOptions = {
	locale: string | undefined;
	timeZone: 'local' | 'utc';
	words: GridImportMessages;
	signal: AbortSignal;
	onProgress?: (done: number) => void;
};

const YES = new Set(['true', '1', 'yes', 'y', 'sí', 'si', 'verdadero', 'x']);
const NO = new Set(['false', '0', 'no', 'n', 'falso']);

type Checked = { error: string } | { error?: undefined; value: unknown };

function converter({
	locale,
	timeZone,
	words
}: Pick<ConvertOptions, 'locale' | 'timeZone' | 'words'>) {
	const formats = localeFormats(locale);
	const utc = timeZone === 'utc';
	// One formatter for all the dates: `toLocaleDateString` makes a new one in each call.
	const dates = new Intl.DateTimeFormat(locale, { timeZone: utc ? 'UTC' : undefined });
	const two = (n: number) => String(n).padStart(2, '0');

	/** Year, month, day, hours, minutes and seconds of a date. */
	const partsOf = (d: Date) =>
		utc
			? [
					d.getUTCFullYear(),
					d.getUTCMonth() + 1,
					d.getUTCDate(),
					d.getUTCHours(),
					d.getUTCMinutes(),
					d.getUTCSeconds()
				]
			: [
					d.getFullYear(),
					d.getMonth() + 1,
					d.getDate(),
					d.getHours(),
					d.getMinutes(),
					d.getSeconds()
				];
	const isoOf = ([y, m, d, h = 0, min = 0, s = 0]: number[]) =>
		`${String(y).padStart(4, '0')}-${two(m)}-${two(d)}` +
		(h || min || s ? `T${two(h)}:${two(min)}:${two(s)}` : '');
	const dateOf = ([y, m, d, h = 0, min = 0, s = 0, ms = 0]: number[]) => {
		const date = new Date(0);
		if (utc) {
			date.setUTCFullYear(y, m - 1, d);
			date.setUTCHours(h, min, s, ms);
		} else {
			date.setFullYear(y, m - 1, d);
			date.setHours(h, min, s, ms);
		}
		return date;
	};

	/** A number of a text, also with a symbol of money, a `%` or parentheses for a negative one. */
	function numberOf(text: string) {
		let t = text.replace(/[\u00a0\u202f]/g, ' ').trim();
		const negative = /^\(.*\)$/.test(t);
		if (negative) t = t.slice(1, -1);
		const percent = t.includes('%');
		t = t
			.replace(/\p{Sc}|%|(?<!\p{L})[A-Z]{3}(?!\p{L})/gu, '')
			.trim()
			.replace(/^([+\-\u2212])\s+/, '$1');
		const found = formats.number(t);
		if (!found) return undefined;
		const value = Number(`${found.whole}.${found.fraction || '0'}${found.power}`);
		if (!Number.isFinite(value)) return undefined;
		return { value: negative ? -value : value, percent, negative, parts: found };
	}

	function read(value: ReadValue, target: Target, record: Record<string, unknown>): Checked {
		const { kind, config } = target;
		if (typeof value === 'object' && value !== null && !(value instanceof Date))
			return { error: words.invalid };
		const text = value instanceof Date ? isoOf(partsOf(value)) : String(value);
		const word = text.trim().toLowerCase();
		if (kind === 'options') {
			const found =
				target.choices!.find((c) => c.label === text || String(c.value) === text) ??
				target.choices!.find((c) => c.label.toLowerCase() === word);
			return found ? { value: found.value } : { error: words.option };
		}
		if (kind === 'custom')
			try {
				return { value: config.parse!(text, record) };
			} catch (e) {
				return { error: e instanceof Error ? e.message : String(e) };
			}
		if (kind === 'number' || kind === 'bigint') {
			if (typeof value === 'number')
				return kind === 'number'
					? { value }
					: Number.isInteger(value)
						? { value: BigInt(value) }
						: { error: words.integer };
			const found = numberOf(text);
			if (!found) return { error: words.number };
			if (kind === 'bigint') {
				const { whole, fraction, power } = found.parts;
				if (power || /[1-9]/.test(fraction)) return { error: words.integer };
				return { value: found.negative ? -BigInt(whole) : BigInt(whole) };
			}
			return { value: found.percent && target.percent ? found.value / 100 : found.value };
		}
		if (kind === 'boolean') {
			if (typeof value === 'boolean') return { value };
			return YES.has(word)
				? { value: true }
				: NO.has(word)
					? { value: false }
					: { error: words.boolean };
		}
		if (kind === 'date' || kind === 'isodate') {
			if (value instanceof Date) return { value: kind === 'date' ? value : text };
			const trimmed = text.trim();
			if (isIsoDate(trimmed) && formats.date(trimmed.slice(0, 10))) {
				if (kind === 'isodate') return { value: trimmed };
				if (/(Z|[+-]\d\d:?\d\d)$/.test(trimmed)) return { value: new Date(trimmed) };
			}
			const parts = typeof value === 'string' ? formats.date(trimmed) : undefined;
			if (!parts) return { error: words.date };
			return { value: kind === 'date' ? dateOf(parts) : isoOf(parts) };
		}
		return { value: text };
	}

	const shown = (v: unknown) => (v instanceof Date ? dates.format(v) : String(v));

	/** The limits of the column, and then `validate`. */
	function check(value: unknown, target: Target, record: Record<string, unknown>) {
		const { min, max, validate } = target.config;
		const rank = (v: unknown) =>
			v instanceof Date ? v.getTime() : typeof value === 'string' ? String(v).slice(0, 10) : v;
		if (min !== undefined && (rank(value) as number) < (rank(min) as number))
			return { error: words.min(shown(min)) };
		if (max !== undefined && (rank(value) as number) > (rank(max) as number))
			return { error: words.max(shown(max)) };
		if (!validate) return { value };
		type Result = { issues?: readonly { message?: string }[]; value?: unknown };
		const done = (answer: unknown): Checked => {
			if (typeof validate !== 'function') {
				const r = answer as Result;
				return r.issues ? { error: r.issues[0]?.message ?? words.invalid } : { value: r.value };
			}
			return typeof answer === 'string' && answer
				? { error: answer }
				: answer === false
					? { error: words.invalid }
					: { value };
		};
		const failed = (e: unknown): Checked => ({ error: e instanceof Error ? e.message : String(e) });
		try {
			const answer =
				typeof validate === 'function'
					? validate(value, record)
					: (validate as { '~standard': { validate(v: unknown): unknown } })['~standard'].validate(
							value
						);
			return typeof (answer as PromiseLike<unknown> | undefined)?.then === 'function'
				? Promise.resolve(answer).then(done, failed)
				: done(answer);
		} catch (e) {
			return failed(e);
		}
	}

	return { read, check, dates };
}

/** Lets the page work between slices of a long task. */
export function pacer(signal: AbortSignal) {
	let last = performance.now();
	return () => {
		signal.throwIfAborted();
		if (performance.now() - last < 12) return undefined;
		return new Promise<void>((resolve) => {
			const channel = new MessageChannel();
			channel.port1.onmessage = () => {
				channel.port1.close();
				last = performance.now();
				resolve();
			};
			channel.port2.postMessage(null);
		});
	};
}

/** The lines of a sheet after the titles, as records with their problems. */
export async function convert(
	rows: readonly ReadValue[][],
	start: number,
	targets: readonly Target[],
	mapping: readonly number[],
	options: ConvertOptions
): Promise<Converted[]> {
	const { read, check, dates } = converter(options);
	const pause = pacer(options.signal);
	const mapped = targets.flatMap((target, t) =>
		mapping[t] >= 0 ? [{ target, at: mapping[t] }] : []
	);
	const out: Converted[] = [];
	for (let i = start; i < rows.length; i++) {
		const cells = rows[i];
		// Only a line without any content is no row. Content in a column that is not imported counts too.
		if (cells.every(blank)) continue;
		const record: Record<string, unknown> = {};
		const texts: Record<string, string> = {};
		const errors: Record<string, string> = {};
		for (const { target, at } of mapped) {
			const { key, config } = target;
			const value = cells[at] ?? null;
			texts[key] =
				value === null
					? ''
					: value instanceof Date
						? dates.format(value)
						: typeof value === 'object'
							? value.error
							: String(value);
			if (blank(value)) {
				if (target.required) errors[key] = options.words.blank;
				else if ('empty' in config) record[key] = config.empty;
				continue;
			}
			let next = read(value, target, record);
			if (next.error === undefined) {
				const checked = check(next.value, target, record);
				next = checked instanceof Promise ? await checked : checked;
			}
			if (next.error === undefined) record[key] = next.value;
			else errors[key] = next.error;
		}
		// Such a line has nothing to import, and the user must see it.
		if (mapped.length && mapped.every(({ at }) => blank(cells[at])) && !Object.keys(errors).length)
			errors[mapped[0].target.key] = options.words.blank;
		out.push({ line: i + 1, record, texts, errors });
		if ((out.length & 127) === 0) {
			const wait = pause();
			if (wait) {
				options.onProgress?.((i - start) / (rows.length - start));
				await wait;
			}
		}
	}
	return out;
}
